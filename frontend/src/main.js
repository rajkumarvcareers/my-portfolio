import { navigation } from './navigation';
import { skills, projects } from './explore';
import { mountChat } from './chat';
navigation();
skills();
projects();
const draft = mountChat();
const theme = document.querySelector('.theme'),
  root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const motion = { on: !reduce.matches };
function apply(light) {
  root.dataset.theme = light ? 'light' : 'dark';
  theme.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  theme.querySelector('.theme-symbol').textContent = light ? '☾' : '☼';
  document.querySelector('meta[name="theme-color"]').content = light ? '#f8f9ff' : '#06070e';
  motion.draw?.();
}
let saved;
try {
  saved = localStorage.getItem('portfolio-theme');
} catch {}
apply(saved === 'light');
theme.onclick = () => {
  apply(root.dataset.theme !== 'light');
  try {
    localStorage.setItem('portfolio-theme', root.dataset.theme);
  } catch {}
};
const toggle = document.querySelector('#pause');
function animate(enabled) {
  motion.on = enabled;
  document.body.classList.toggle('still', !enabled);
  toggle.hidden = false;
  toggle.textContent = enabled ? 'Ⅱ' : '▷';
  toggle.setAttribute('aria-label', enabled ? 'Pause motion' : 'Play motion');
  motion.draw?.();
}
toggle.onclick = () => animate(!motion.on);
reduce.onchange = () => animate(!reduce.matches);
animate(motion.on);
const art = document.querySelector('.art');
new IntersectionObserver(async ([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  try {
    const { render, network } = await import('./field/index');
    render(document.querySelector('#field'), motion);
    network(art, motion, draft);
    const phase = document.querySelector('#phase');
    phase.textContent = 'Explore skills';
    phase.classList.add('ready');
  } catch {
    art.hidden = true;
  }
}).observe(art);
const reveal = new IntersectionObserver((entries) =>
  entries.forEach(({ target, isIntersecting }) => target.classList.toggle('seen', isIntersecting)),
);
document
  .querySelectorAll('.timeline-item,.project-card,.section-heading,.education-card')
  .forEach((node) => reveal.observe(node));
if (matchMedia('(pointer:fine)').matches)
  for (const element of document.querySelectorAll('.primary,.project-card')) {
    element.onpointermove = (event) => {
      if (!motion.on) return;
      const rect = element.getBoundingClientRect(),
        x = event.clientX - rect.left,
        y = event.clientY - rect.top;
      if (element.matches('.primary'))
        element.style.transform = `translate(${(x - rect.width / 2) * 0.06}px,${(y - rect.height / 2) * 0.1}px)`;
      else
        element.style.background = `radial-gradient(420px at ${x}px ${y}px,var(--soft),var(--bg))`;
    };
    element.onpointerleave = () => {
      element.style.transform = '';
      element.style.background = '';
    };
  }
