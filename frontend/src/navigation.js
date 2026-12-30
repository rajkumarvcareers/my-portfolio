export function navigation() {
  const menu = document.querySelector('.menu-button'),
    nav = document.querySelector('#main-nav');
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const sections = links.map((link) => document.querySelector(link.hash));
  function expand(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', (open ? 'Close' : 'Open') + ' navigation');
  }
  menu.onclick = () => expand(!nav.classList.contains('open'));
  nav.onclick = (event) => {
    if (event.target.closest('a')) expand(false);
  };
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      expand(false);
      menu.focus();
    }
  });
  const timeline = document.querySelector('.timeline');
  let queued = false;
  function update() {
    queued = false;
    const rect = timeline.getBoundingClientRect();
    timeline.style.setProperty(
      '--progress',
      Math.max(0, Math.min(1, (innerHeight * 0.7 - rect.top) / rect.height)),
    );
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 15;
    const current = atEnd
      ? sections.length - 1
      : Math.max(
          0,
          sections.findLastIndex((section) => section.getBoundingClientRect().top <= 150),
        );
    links.forEach((link, i) => {
      link.classList.toggle('active', current === i);
      if (current === i) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  for (const type of ['scroll', 'resize'])
    addEventListener(
      type,
      () => {
        if (!queued) {
          queued = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true },
    );
  update();
  document.querySelector('#year').textContent = new Date().getFullYear();
  document.querySelector('#copy-email').onclick = async () => {
    const address = document.querySelector('.contact-actions .email'),
      status = document.querySelector('#copy-status');
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      status.textContent = ' Email address copied.';
    } catch {
      window.getSelection()?.selectAllChildren(address);
      status.textContent = ' Select Copy to save the highlighted address.';
    }
  };
}
