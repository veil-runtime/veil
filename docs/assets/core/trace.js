const host = document.querySelector('#trace-view');
const status = document.querySelector('#trace-status');
const list = document.querySelector('#trace-events');
const next = document.querySelector('#trace-next');
const reset = document.querySelector('#trace-reset');
try {
  const response = await fetch(host.dataset.trace);
  if (!response.ok) throw new Error('Trace unavailable');
  const trace = await response.json();
  let cursor = 0;
  const update = () => {
    status.textContent = `${cursor} of ${trace.events.length} recorded events · Job ${trace.status}`;
    next.disabled = cursor >= trace.events.length;
    reset.disabled = cursor === 0;
  };
  next.addEventListener('click', () => {
    const event = trace.events[cursor++];
    const item = document.createElement('li');
    item.textContent = `${event.type}${event.stepId ? ` · ${event.stepId}` : ''}`;
    list.append(item);
    update();
  });
  reset.addEventListener('click', () => { cursor = 0; list.replaceChildren(); update(); });
  update();
} catch {
  status.textContent = 'The trace could not load. Read the complete JSON linked below.';
}
