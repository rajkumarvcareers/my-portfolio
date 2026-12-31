import { icon } from './icons';
const stageNames = [
  'Ingestion',
  'Chunking',
  'Embedding',
  'Vector index',
  'Query embedding',
  'Retrieval',
  'Inference',
  'Output',
];
export function panel(sheet, root, item, select, jump, ask) {
  sheet.replaceChildren();
  sheet.scrollTop = 0;
  const add = (tag, text, cls = '', parent = sheet) => {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    parent.append(n);
    return n;
  };
  const title = add('h2', item.name);
  title.id = 'chosen-skill';
  title.insertAdjacentHTML('afterbegin', icon(item));
  add('div', item.area, 'specialty');
  add('p', item.summary);
  if (item.employer) {
    const job = add('button', item.employer + ' ↗', 'skill-job');
    job.setAttribute('aria-label', 'View experience at ' + item.employer);
    job.onclick = () => jump(document.querySelectorAll('.timeline-item')[item.role]);
  }
  if (item.projects.length) {
    add('h3', 'Explore related projects');
    for (const p of item.projects) {
      const link = add('button', p.title + ' ↗', 'case-link');
      link.onclick = () => jump(document.getElementById(p.section));
    }
    add(
      'p',
      (item.projects.length > 1 ? item.projects[0].title + ' · ' : '') + item.outcome,
      'case-result',
    );
  }
  if (item.stage != null) {
    const lab = add('a', 'Explore 3D RAG lab · ' + stageNames[item.stage] + ' ↗', 'skill-lab');
    lab.href = './lab/?stage=' + item.stage;
    add('small', 'Local demonstration with simulated LLM inference.');
  }
  add('h3', 'Related skills');
  const related = add('div', '', 'skill-relations');
  for (const sibling of [root, ...root.children].filter((n) => n !== item)) {
    const btn = add('button', sibling.name, '', related);
    btn.onclick = () => {
      select(sibling);
      sheet.querySelector('h2').setAttribute('tabindex', '-1');
      sheet.querySelector('h2').focus({ preventScroll: true });
    };
  }
  add('button', 'Ask Raj AI ↗', 'skill-ask').onclick = () =>
    ask(
      'How has Raj used ' +
        (item.name === 'Vector DBs' ? 'vector databases' : item.name) +
        ' in his work?',
    );
}
