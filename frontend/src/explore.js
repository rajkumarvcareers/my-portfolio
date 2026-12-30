import { titles, descriptions, colors, coords, pairs, hints } from './content';
function diagram(vectors) {
  const create = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  };
  const svg = create('svg', {
    'aria-hidden': true,
    viewBox: '0 0 600 420',
    preserveAspectRatio: 'none',
  });
  if (vectors)
    coords.forEach(([x, y], i) => {
      for (let k = 1; k <= 105; k++) {
        const radius = Math.sqrt(k) * 6,
          angle = k * 2.4 + i;
        svg.append(
          create('circle', {
            cx: x * 6 + Math.cos(angle) * radius * 1.22,
            cy: y * 4.2 + Math.sin(angle) * radius * 0.79 + Math.cos(angle) * radius * 0.33,
            r: 1 + (k % 4) * 0.52,
            opacity: 0.32 + (k % 5) * 0.13,
            fill: colors[i],
          }),
        );
      }
    });
  else
    for (const [start, end] of pairs) {
      const [x, y] = coords[start],
        [u, v] = coords[end];
      svg.append(create('line', { x1: x + '%', y1: y + '%', x2: u + '%', y2: v + '%' }));
    }
  return svg;
}
export function skills() {
  const map = document.querySelector('#map'),
    info = document.querySelector('#inspector'),
    cards = document.querySelectorAll('.skill-card'),
    modes = document.querySelector('#modes');
  let selected = 0;
  const nodes = coords.map(([x, y], i) => {
    const button = document.createElement('button');
    button.textContent = titles[i];
    button.style.left = x + '%';
    button.style.top = y + '%';
    button.style.setProperty('--node', colors[i]);
    button.onfocus = button.onpointerenter = () => highlight(i);
    button.onblur = button.onpointerleave = () => highlight(selected);
    button.onclick = () => select(i);
    return button;
  });
  function highlight(i) {
    map
      .querySelectorAll('line')
      .forEach((line, index) => line.classList.toggle('lit', pairs[index].includes(i)));
    nodes.forEach((node, j) =>
      node.classList.toggle(
        'related',
        pairs.some((edge) => edge.includes(i) && edge.includes(j)),
      ),
    );
  }
  function select(i) {
    selected = i;
    highlight(i);
    nodes.forEach((node, j) => node.setAttribute('aria-pressed', i === j));
    const text = document.createElement('p');
    text.textContent = descriptions[i];
    info.replaceChildren(
      cards[i].querySelector('h3').cloneNode(true),
      text,
      cards[i].querySelector('.chips').cloneNode(true),
    );
    info.style.setProperty('--node', colors[i]);
  }
  function display(mode) {
    Array.from(modes.children).forEach((button, i) =>
      button.setAttribute('aria-pressed', mode === i),
    );
    document.querySelector('.skill-grid').hidden = mode !== 2;
    document.querySelector('#explore').hidden = mode === 2;
    if (mode === 2) return;
    map.classList.toggle('vectors', mode === 1);
    map.replaceChildren(diagram(mode === 1));
    if (mode === 1) {
      const note = document.createElement('small');
      note.textContent = 'Conceptual clusters · No measured embeddings';
      map.append(note);
    }
    map.append(...nodes);
    select(selected);
  }
  modes.hidden = false;
  Array.from(modes.children).forEach((button, i) => (button.onclick = () => display(i)));
  display(0);
}
export function projects() {
  document.querySelectorAll('.project-card').forEach((card, i) => {
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.setAttribute('aria-live', 'polite');
    card.querySelector('.project-visual').append(hint);
    const nodes = card.querySelectorAll('.diagram-node');
    nodes.forEach((node, j) => {
      const label = hints[i][j];
      node.setAttribute('aria-label', node.innerText + ' — ' + label);
      node.onclick =
        node.onfocus =
        node.onpointerenter =
          () => {
            hint.textContent = label;
            nodes.forEach((item) => item.classList.toggle('chosen', item === node));
          };
    });
    nodes[0].click();
    const details = card.querySelector('details');
    card.querySelector('.project-info').onclick = (event) => {
      if (!event.target.closest('a')) details.open = !details.open;
    };
  });
}
