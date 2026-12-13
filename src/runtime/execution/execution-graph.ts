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
  const state = new Uint8Array(steps.length);
  const visit = (position: number): void => {
    if (state[position] === 2) return;
    state[position] = 1;
    for (const dependency of edges[position]) {
      const predecessor = index.get(dependency)!;
      if (state[predecessor] === 1) {
        issues.push({ stepIndex: position, dependency, code: 'CYCLIC_DEPENDENCY' });
      } else if (state[predecessor] === 0) visit(predecessor);
    }
    state[position] = 2;
  };
  for (let position = 0; position < steps.length; position++) if (state[position] === 0) visit(position);
  return issues;
}
