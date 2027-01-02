export function element(parent, tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}
export function button(parent, label, onClick) {
  const node = element(parent, 'button', label);
  node.type = 'button';
  node.onclick = onClick;
  return node;
}
function markdown(box, text) {
  box.replaceChildren();
  text.split('\x60\x60\x60').forEach((chunk, i) => {
    if (i % 2) {
      const pre = element(box, 'pre');
      chunk
        .split(/(\b(?:def|return|const|function|class|import|if|for|await|async)\b)/)
        .forEach((word, j) => element(pre, j % 2 ? 'b' : 'span', word));
    } else
      for (const piece of chunk.split(/(\*\*[^*]+\*\*|\x60[^\x60]+\x60)/)) {
        if (piece.startsWith('**')) element(box, 'strong', piece.slice(2, -2));
        else if (piece.startsWith('\x60')) element(box, 'code', piece.slice(1, -1));
        else box.append(document.createTextNode(piece));
      }
  });
}
const stages = [
  'Ingestion',
  'Chunking',
  'Embedding',
  'Index',
  'Query',
  'Retrieval',
  'Inference',
  'Output',
];
const links = {
  download_resume: ['Download PDF', './assets/Raj_Kumar_V_Resume.pdf'],
  open_repository: ['GitHub', 'https://github.com/rajkumarvcareers/my-portfolio'],
  show_contact_information: ['LinkedIn', 'https://www.linkedin.com/in/raj-kumar-vankudoth'],
};
function speak(node, text) {
  const stopping = node.textContent === 'Stop voice';
  speechSynthesis.cancel();
  if (stopping) {
    node.textContent = 'Listen';
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.onend = utterance.onerror = () => (node.textContent = 'Listen');
  node.textContent = 'Stop voice';
  speechSynthesis.speak(utterance);
}
export function display(turn, box, result, close, retry) {
  const { rows, answer, metrics, tool, stage, ms } = result;
  markdown(box, answer);
  const sources = rows.length ? element(turn, 'details', '', 'sources') : null;
  if (sources) element(sources, 'summary', 'View sources');
  const seen = new Set();
  for (const row of rows) {
    const key = row.section + ':' + row.title;
    if (seen.has(key)) continue;
    seen.add(key);
    const citation = element(sources, 'a', row.title);
    citation.href = '#' + row.section;
    citation.onclick = () => {
      document
        .getElementById(row.section)
        ?.querySelector('details.project-details')
        ?.setAttribute('open', '');
      close();
    };
  }
  const actions = element(turn, 'div', '', 'actions');
  function external(label, url) {
    const link = element(actions, 'a', label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }
  if (links[tool] && (tool !== 'show_contact_information' || answer.includes('linkedin.com'))) {
    const [label, url] = links[tool];
    const link = external(
      label,
      tool === 'download_resume' ? document.querySelector('a[download]')?.href || url : url,
    );
    if (tool === 'download_resume') link.download = 'Raj_Kumar_V_Resume.pdf';
  }
  if (stage != null || rows.some((r) => r.section === 'knowledge-discovery'))
    external(
      'Explore 3D RAG System' + (stage == null ? '' : ' · ' + stages[stage]),
      './lab/' + (stage == null ? '' : '?stage=' + stage),
    );
  button(actions, 'Copy', async (event) => {
    const node = event.currentTarget;
    try {
      await navigator.clipboard.writeText(box.innerText);
      node.textContent = 'Copied';
    } catch {
      window.getSelection()?.selectAllChildren(box);
    }
  });
  if ('speechSynthesis' in window)
    button(actions, 'Listen', (event) => speak(event.currentTarget, box.innerText));
  if (tool === 'social') return;
  const details = element(turn, 'details');
  element(details, 'summary', 'Execution details');
  element(
    details,
    'p',
    metrics
      ? 'AI generation completed'
      : result.limit
        ? (result.attempted ? 'Request limited' : 'Local answer during cooldown') +
          ' · ' +
          result.limit.code
        : result.attempted
          ? 'API request failed · Local fallback'
          : 'Local processing · No AI request',
  );
  element(
    details,
    'p',
    tool +
      ' · Local retrieval ' +
      ms.toFixed(2) +
      ' ms' +
      (metrics
        ? ' · ' +
          metrics.model +
          ' · ' +
          metrics.ranking +
          ' ranking · ' +
          metrics.ms +
          ' ms · ' +
          (metrics.tokens ?? 'unknown') +
          ' tokens'
        : ''),
  );
  element(
    details,
    'p',
    (result.retrieved ?? rows.length) +
      ' source records' +
      (result.reason ? ' · ' + result.reason : ''),
  );
  if (metrics?.retrieval_ms != null)
    element(details, 'p', 'Server retrieval ' + metrics.retrieval_ms + ' ms');
  button(actions, metrics ? 'Regenerate' : 'Search again', retry).className = 'again';
}
