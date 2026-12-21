// Playback only: state is projected from the recorded runtime events.
const host = document.querySelector('#trace-view');
const status = document.querySelector('#trace-status');
const explanation = document.querySelector('#trace-explanation');
const list = document.querySelector('#trace-events');
const next = document.querySelector('#trace-next');
const previous = document.querySelector('#trace-previous');
const reset = document.querySelector('#trace-reset');
const slider = document.querySelector('#trace-position');
const nodes = [...document.querySelectorAll('[data-step]')];
try {
  const response = await fetch(host.dataset.trace);
  if (!response.ok) throw new Error('Trace unavailable');
  const trace = await response.json();
  if (trace.coreVersion !== '1.1.0' || !Array.isArray(trace.events) || trace.events.length > 200 ||
      !trace.events.every(event => typeof event.type === 'string' &&
        (event.stepId === undefined || ['identity', 'eligibility', 'summary'].includes(event.stepId)))) {
    throw new Error('Unsupported trace');
  }
  let cursor = 0;
  for (const event of trace.events) {
    const item = document.createElement('li');
    item.textContent = `${event.type}${event.stepId ? ` · ${event.stepId}` : ''}`;
    list.append(item);
  }
  const update = () => {
    const seen = trace.events.slice(0, cursor);
    for (const node of nodes) {
      let state = 'pending';
      for (const event of seen) {
        if (event.stepId !== node.dataset.step) continue;
        if (event.type === 'step.scheduled') state = 'scheduled';
        if (event.type === 'step.started') state = 'running';
        if (event.type === 'step.settled') state = 'completed';
      }
      node.dataset.state = state;
      node.querySelector('.node-state').textContent = state;
    }
    const event = seen.at(-1);
    status.textContent = `Event ${cursor} of ${trace.events.length}${event ? ` · ${event.type}${event.stepId ? ` · ${event.stepId}` : ''}` : ' · Ready to explore'}`;
    let message = 'Move through the trace to see independent checks enter before the dependent summary.';
    if (event?.type === 'admission.started') message = 'Core begins validating the submitted plan before Job creation.';
    if (event?.type === 'admission.accepted') message = 'The plan passed admission. Scheduling can now begin.';
    if (event?.type === 'step.scheduled') message = 'This step is ready for the governed execution path. Scheduling alone is not capability entry.';
    if (event?.type === 'step.started') message = event.stepId === 'summary' ? 'Both checks settled successfully. The summary can now enter.' : 'The check entered. Both checks can be in flight under the host concurrency bound of two.';
    if (event?.type === 'work.settled') message = 'The tracked operation settled. Its step settlement observation follows separately.';
    if (event?.type === 'step.settled') message = 'This step settled successfully. Dependent work still waits for every declared prerequisite.';
    if (event?.type === 'execution.terminal') message = `The recorded Job finished with status ${trace.status}. No external account was created.`;
    explanation.textContent = message;
    next.disabled = cursor >= trace.events.length;
    previous.disabled = reset.disabled = cursor === 0;
    slider.value = String(cursor);
  };
  next.addEventListener('click', () => { cursor = Math.min(cursor + 1, trace.events.length); update(); });
  previous.addEventListener('click', () => { cursor = Math.max(cursor - 1, 0); update(); });
  reset.addEventListener('click', () => { cursor = 0; update(); });
  slider.max = String(trace.events.length);
  slider.disabled = false;
  slider.addEventListener('input', () => { cursor = Number(slider.value); update(); });
  update();
} catch {
  status.textContent = 'The trace could not load. Read the complete JSON linked below.';
}
