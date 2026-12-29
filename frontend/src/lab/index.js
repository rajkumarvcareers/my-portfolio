import { pipeline } from './pipeline';
import { sample, stages } from './content';
import { mountScene } from './scene/renderer';
const el = (id) => document.getElementById(id);
const state = { current: -1, finished: false, paused: false, stageStart: 0 };
let session,
  timer,
  selected = 0,
  running = false;
function buttons(parent) {
  return stages.map(([title, short], i) => {
    const button = document.createElement('button');
    button.textContent = parent === 'labels' ? title : i + 1 + '. ' + short;
    button.onclick = () => inspect(i);
    el(parent).append(button);
    return button;
  });
}
const steps = buttons('stages'),
  labels = buttons('labels');
function inspect(i) {
  selected = i;
  el('stageTitle').textContent = stages[i][0];
  el('stageDesc').textContent = stages[i][2];
  el('stageType').textContent = i === 6 ? 'SIMULATED LLM' : 'LOCAL PROCESSING';
  el('stageOutput').textContent =
    session?.data.outputs[i] || 'Run the pipeline to inspect data at this stage.';
  update();
}
function update() {
  const { current, paused, finished } = state;
  steps.forEach((node, i) => {
    const done = i < current || finished ? 'done' : '';
    node.className = (i === selected ? 'active ' : '') + done;
    labels[i].className =
      'node-label ' + (i === selected || (i === current && !finished) ? 'active ' : '') + done;
  });
  el('counter').textContent = current + 1 + ' / 8 stages';
  el('bar').style.width = (current + 1) * 12.5 + '%';
  el('run').disabled = running || paused;
  el('step').disabled = running || finished;
  el('pause').disabled = !running && !paused;
  el('pause').textContent = paused ? '▶ Resume' : 'Ⅱ Pause';
  el('status').textContent = finished
    ? 'Complete'
    : paused
      ? 'Paused'
      : running
        ? 'Running'
        : 'Ready';
  el('status').classList.toggle('running', running);
}
function reset() {
  clearTimeout(timer);
  running = false;
  session = null;
  Object.assign(state, { current: -1, finished: false, paused: false });
  el('trace').textContent = 'Waiting for execution.';
  el('answer').textContent =
    'Run the pipeline to see a response grounded in the retrieved documents.';
  el('evidence').textContent = 'No results yet.';
  for (const name of ['chunkCount', 'retrievedCount', 'latency']) el(name).textContent = '—';
  inspect(0);
}
function showEvidence(matches) {
  el('retrievedCount').textContent = matches.length;
  const panel = el('evidence');
  panel.textContent = matches.length ? '' : 'No matching evidence.';
  for (const row of matches) {
    const item = document.createElement('div'),
      title = document.createElement('strong');
    title.textContent = row.id + ' · ' + row.score.toFixed(3) + ' cosine similarity';
    item.append(title, document.createElement('br'), document.createTextNode(row.text));
    panel.append(item);
  }
}
function advance(auto = false) {
  clearTimeout(timer);
  if (state.finished) reset();
  try {
    session ??= pipeline(el('docs').value, el('query').value, Number(el('topK').value));
  } catch (error) {
    el('status').textContent = error.message;
    return false;
  }
  state.stageStart = performance.now();
  const duration = session.next(),
    index = ++state.current,
    { data } = session;
  if (index === 0) el('trace').replaceChildren();
  if (index === 1) el('chunkCount').textContent = data.rows.length;
  if (index === 5) showEvidence(data.matches);
  if (index === 7) {
    state.finished = true;
    state.paused = false;
    el('answer').textContent = data.answer;
  }
  const item = document.createElement('div');
  item.textContent = '✓ ' + stages[index][0] + ' · ' + duration.toFixed(2) + ' ms';
  el('trace').append(item);
  el('trace').scrollTop = el('trace').scrollHeight;
  el('latency').textContent = data.elapsed.toFixed(1) + ' ms';
  running = auto && !state.finished;
  inspect(index);
  if (running) timer = setTimeout(() => advance(true), 1550);
  return true;
}
el('run').onclick = () => advance(true);
el('step').onclick = () => advance();
el('pause').onclick = () => {
  clearTimeout(timer);
  state.paused = running;
  running = !state.paused;
  if (running) timer = setTimeout(() => advance(true), 400);
  update();
};
el('reset').onclick = reset;
el('sample').onclick = () => {
  el('docs').value = sample;
  reset();
};
el('docs').value = sample;
document.querySelectorAll('[data-q]').forEach(
  (button) =>
    (button.onclick = () => {
      el('query').value = button.dataset.q;
      reset();
    }),
);
for (const id of ['docs', 'query', 'topK'])
  el(id).onchange = () => {
    if (session) reset();
  };
inspect(0);
function seek(stage) {
  if (!Number.isInteger(stage) || stage < 0 || stage > 7) return;
  reset();
  for (let i = 0; i <= stage; i++) if (!advance()) break;
}
window.addEventListener('raj:stage', (event) => seek(event.detail));
const stage = new URLSearchParams(location.search).get('stage');
if (/^[0-7]$/.test(stage)) seek(Number(stage));
mountScene(el('gl'), labels, inspect, state);
