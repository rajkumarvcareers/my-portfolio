import { skills, links } from './skills';
import { project } from './projection';
import { icon } from './icons';
import { panel } from './panel';

export function network(art, motion, draft) {
  const add = (parent, tag, cls) => {
    const el = document.createElement(tag);
    el.className = cls;
    parent.append(el);
    return el;
  };
  const surface = add(art, 'div', 'skill-surface');
  surface.setAttribute('role', 'group');
  surface.setAttribute('aria-label', 'Explore technical skills');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  surface.append(svg);
  const tip = add(surface, 'div', 'skill-tip');
  tip.hidden = true;
  const dialog = add(document.body, 'dialog', 'skill-explorer');
  dialog.setAttribute('aria-labelledby', 'chosen-skill');
  const back = add(dialog, 'button', 'skill-back');
  back.textContent = '← All skills';
  const exit = add(dialog, 'button', 'skill-exit');
  exit.textContent = '×';
  exit.setAttribute('aria-label', 'Close skill explorer');
  const viewport = add(dialog, 'div', 'skill-viewport');
  const sheet = add(dialog, 'section', 'skill-sheet');
  sheet.setAttribute('aria-live', 'polite');
  const resume = add(art, 'button', 'skill-resume');
  resume.hidden = true;
  let group,
    selected,
    nodes = [],
    paths = [],
    hover = -1,
    clock = 0,
    width = 0,
    origin,
    returnTo;
  const pointer = { x: 0, y: 0, inside: false };
  let pinned;
  function frame(t = clock) {
    clock = t;
    if (!width) return;
    const pts = nodes.map(({ button }, i) => {
      const active = hover === i;
      const [x, y, s] = project(
        i,
        nodes.length - 1,
        active && pinned != null ? pinned : t,
        !!group,
        pointer,
        active,
        width < 470,
      );
      const a = width * (0.5 + x * (group ? 0.415 : 0.423)),
        b = width * (0.48 + y * (group ? 0.415 : 0.43));
      button.style.transform =
        'translate3d(' +
        a.toFixed(1) +
        'px,' +
        b.toFixed(1) +
        'px,0) translate(-50%,-50%) scale(' +
        s.toFixed(3) +
        ')';
      return [a, b];
    });
    for (const { a, b, line, dot, k } of paths) {
      const [x, y] = pts[a],
        [u, v] = pts[b];
      line.setAttribute('d', 'M' + x + ' ' + y + 'L' + u + ' ' + v);
      const f = (t * 0.24 + k * 0.381) % 1;
      dot.setAttribute('cx', x + (u - x) * f);
      dot.setAttribute('cy', y + (v - y) * f);
    }
  }
  function light(i) {
    pinned = i >= 0 ? clock : null;
    hover = i;
    const active = i >= 0 ? i : nodes.findIndex((n) => n.item === selected);
    const connected = new Set([active]);
    for (const edge of paths) {
      const hit = edge.a === active || edge.b === active;
      if (hit) {
        connected.add(edge.a);
        connected.add(edge.b);
      }
      edge.g.classList.toggle('hot', hit);
      edge.g.classList.toggle('dim', active >= 0 && !hit);
    }
    nodes.forEach(({ button }, j) => {
      button.classList.toggle('lit', j === active);
      button.classList.toggle('dim', active >= 0 && !connected.has(j));
    });
    tip.hidden = group != null || i < 0;
    if (!tip.hidden) {
      const item = nodes[i].item;
      tip.textContent =
        item.area +
        ' · ' +
        item.children
          .slice(0, 3)
          .map((x) => x.name)
          .join(' · ') +
        ' · Explore ↗';
    }
  }
  function choose(item) {
    selected = item;
    for (const n of nodes) n.button.setAttribute('aria-pressed', String(item === n.item));
    light(-1);
    panel(sheet, group, item, choose, jump, (q) => {
      close();
      draft(q);
    });
  }
  function build(start) {
    for (const n of nodes) n.button.remove();
    svg.replaceChildren();
    const items = group ? [group, ...group.children] : skills;
    const pairs = group ? group.children.map((_, i) => [0, i + 1]) : links;
    paths = pairs.map(([a, b], k) => {
      const make = (parent, tag) =>
        parent.appendChild(document.createElementNS(svg.namespaceURI, tag));
      const g = make(svg, 'g'),
        line = make(g, 'path'),
        dot = make(g, 'circle');
      dot.setAttribute('r', '2');
      return { a, b, k, g, line, dot };
    });
    nodes = items.map((item, i) => {
      const button = add(surface, 'button', 'skill-orb tone-' + item.index);
      button.innerHTML = '<span>' + icon(item) + '</span><b></b>';
      button.lastChild.textContent = item.name;

      button.setAttribute('aria-label', item.name);
      button.setAttribute('aria-description', item.area + '. Select to explore.');
      button.onpointerenter = (e) => {
        if (e.pointerType !== 'touch') light(i);
      };
      button.onpointerleave = () => light(-1);
      button.onfocus = () => light(i);
      button.onblur = () => light(-1);
      button.onclick = () => (group ? choose(item) : open(item, item));
      return { button, item };
    });
    width = surface.clientWidth;
    pointer.inside = false;
    pointer.x = pointer.y = 0;
    frame();
    light(-1);
    if (motion.on) {
      const anchor = start || [width / 2, width / 2];
      nodes.forEach(({ button }, i) => {
        const end = button.style.transform;
        const from =
          'translate(' + anchor[0] + 'px,' + anchor[1] + 'px) translate(-50%,-50%) scale(.5)';
        button.animate(
          [
            { transform: start ? from : end, opacity: 0 },
            { transform: end, opacity: 1 },
          ],
          { duration: 480, delay: 32 * i, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' },
        );
      });
      svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 560 });
    }
  }
  function open(parent, item) {
    const index = skills.indexOf(parent);
    const source = nodes[index].button.getBoundingClientRect();
    origin = document.createElement('div');
    origin.className = 'art skill-placeholder';
    art.before(origin);
    group = parent;
    resume.hidden = true;
    viewport.append(art);
    dialog.showModal();
    const bounds = surface.getBoundingClientRect();
    if (motion.on) {
      const cx = source.left + source.width / 2 - bounds.left - bounds.width / 2;
      const cy = source.top + source.height / 2 - bounds.top - bounds.height / 2;
      const timing = { duration: 510, easing: 'cubic-bezier(.22,.75,.24,1)' };
      art.querySelector('canvas').animate(
        [
          { translate: cx * 0.24 + 'px ' + cy * 0.24 + 'px', scale: '.77', opacity: 0.4 },
          { translate: '0 0', scale: '1', opacity: 1 },
        ],
        timing,
      );
      sheet.animate(
        [
          { opacity: 0, translate: '0 14px' },
          { opacity: 1, translate: '0 0' },
        ],
        timing,
      );
    }
    build([
      source.left + source.width / 2 - bounds.left,
      source.top + source.height / 2 - bounds.top,
    ]);
    choose(item);
    exit.focus({ preventScroll: true });
  }
  function close() {
    const i = skills.indexOf(group);
    dialog.close();
    origin.replaceWith(art);
    group = selected = null;
    build();
    nodes[i].button.focus({ preventScroll: true });
    light(-1);
  }
  function jump(target) {
    const parent = group,
      item = selected;
    close();
    returnTo = () => open(parent, item);
    resume.textContent = '↩ ' + item.name;
    resume.hidden = false;
    if (target.id === 'knowledge-discovery' && !target.querySelector('.skill-lab')) {
      const lab = add(target.querySelector('details'), 'a', 'skill-lab');
      lab.href = './lab/?stage=0';
      lab.textContent = 'Explore 3D RAG lab ↗';
    }
    target.querySelector('details')?.setAttribute('open', '');
    target.classList.add('seen');
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.style.scrollMarginTop = '96px';
    target.scrollIntoView({ behavior: motion.on ? 'smooth' : 'instant', block: 'start' });
    if (motion.on)
      target.animate(
        [
          { outline: '2px solid var(--accent)', outlineOffset: '5px' },
          { outline: '2px solid transparent', outlineOffset: '10px' },
        ],
        { duration: 2300 },
      );
  }
  resume.onclick = () => {
    resume.hidden = true;
    returnTo();
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  back.onclick = exit.onclick = close;
  dialog.onclick = (e) => {
    if (e.target === dialog) close();
  };
  art.addEventListener('pointermove', (e) => {
    if (!motion.on || e.pointerType === 'touch') return;
    const b = surface.getBoundingClientRect();
    pointer.x = ((e.clientX - b.left) / width) * 2 - 1;
    pointer.y = ((e.clientY - b.top) / width) * 2 - 1;
    pointer.inside = true;
  });
  art.onpointerleave = () => {
    pointer.x = pointer.y = 0;
    pointer.inside = false;
  };
  new ResizeObserver(() => {
    width = surface.clientWidth;
    frame();
  }).observe(surface);
  build();
  motion.network = frame;
}
