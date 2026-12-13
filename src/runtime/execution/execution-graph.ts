/** Internal graph admission. The caller captures step IDs and dependencies first. */
export interface GraphStep {
  readonly id: string;
  readonly dependsOn?: readonly string[];
}

export interface GraphIssue {
  readonly stepIndex: number;
  readonly dependency?: string;
  readonly code: 'INVALID_DEPENDENCIES' | 'UNKNOWN_DEPENDENCY' | 'DUPLICATE_DEPENDENCY' | 'SELF_DEPENDENCY' | 'CYCLIC_DEPENDENCY';
}

export function validateExecutionGraph(steps: readonly GraphStep[]): readonly GraphIssue[] {
  const issues: GraphIssue[] = [];
  const index = new Map(steps.map((step, position) => [step.id, position]));
  const edges: string[][] = [];
  for (const [stepIndex, step] of steps.entries()) {
    const dependencies = step.dependsOn;
    if (dependencies === undefined) { edges.push([]); continue; }
    if (!Array.isArray(dependencies) || dependencies.some(value => typeof value !== 'string')) {
      issues.push({ stepIndex, code: 'INVALID_DEPENDENCIES' });
      edges.push([]);
      continue;
    }
    const seen = new Set<string>();
    const valid: string[] = [];
    for (const dependency of dependencies) {
      if (seen.has(dependency)) issues.push({ stepIndex, dependency, code: 'DUPLICATE_DEPENDENCY' });
      else if (dependency === step.id) issues.push({ stepIndex, dependency, code: 'SELF_DEPENDENCY' });
      else if (!index.has(dependency)) issues.push({ stepIndex, dependency, code: 'UNKNOWN_DEPENDENCY' });
      else valid.push(dependency);
      seen.add(dependency);
    }
    edges.push(valid);
  }
  const indegree = edges.map(dependencies => dependencies.length);
  const successors = steps.map(() => [] as number[]);
  for (const [position, dependencies] of edges.entries()) {
    for (const dependency of dependencies) successors[index.get(dependency)!].push(position);
  }
  const ready: number[] = [];
  for (let position = 0; position < steps.length; position++) {
    if (indegree[position] === 0) ready.push(position);
  }
  let visited = 0;
  for (let cursor = 0; cursor < ready.length; cursor++) {
    const position = ready[cursor];
    visited++;
    for (const successor of successors[position]) {
      if (--indegree[successor] === 0) ready.push(successor);
    }
  }
  if (visited !== steps.length) {
    const position = indegree.findIndex(value => value > 0);
    const dependency = edges[position].find(id => indegree[index.get(id)!] > 0);
    issues.push({ stepIndex: position, dependency, code: 'CYCLIC_DEPENDENCY' });
  }
  return issues;
}

/** Bounded scheduler; callers retain sole ownership of state transitions in runStep. */
export async function scheduleExecutionGraph(
  steps: readonly GraphStep[],
  limit: number,
  runStep: (stepIndex: number) => Promise<void>,
  checkpoint: () => void = () => {}
): Promise<{ readonly completed: readonly number[]; readonly failed: readonly number[]; readonly skipped: readonly number[] }> {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error('Graph concurrency limit must be positive');
  const issues = validateExecutionGraph(steps);
  if (issues.length) throw new Error(`Invalid execution graph: ${issues[0].code}`);
  const completed = new Set<number>();
  const failed = new Set<number>();
  const skipped = new Set<number>();
  const active = new Map<number, Promise<void>>();
  const positions = new Map(steps.map((step, position) => [step.id, position]));
  let stopped = false;
  while (completed.size + failed.size + skipped.size < steps.length) {
    try { checkpoint(); } catch { stopped = true; }
    if (!stopped) {
      for (const [position, step] of steps.entries()) {
        if (active.size >= limit) break;
        if (completed.has(position) || failed.has(position) || skipped.has(position) || active.has(position)) continue;
        const predecessors = (step.dependsOn ?? []).map(id => positions.get(id)!);
        if (predecessors.some(index => failed.has(index) || skipped.has(index))) {
          skipped.add(position); continue;
        }
        if (!predecessors.every(index => completed.has(index))) continue;
        try { checkpoint(); } catch { stopped = true; break; }
        const work = Promise.resolve().then(() => runStep(position)).then(
          () => { completed.add(position); },
          () => { failed.add(position); stopped = true; }
        ).finally(() => { active.delete(position); });
        active.set(position, work);
      }
    }
    if (active.size === 0) {
      for (let position = 0; position < steps.length; position++) {
        if (!completed.has(position) && !failed.has(position)) skipped.add(position);
      }
      break;
    }
    await Promise.race(active.values());
  }
  return { completed: [...completed].sort((a, b) => a - b),
    failed: [...failed].sort((a, b) => a - b), skipped: [...skipped].sort((a, b) => a - b) };
}
