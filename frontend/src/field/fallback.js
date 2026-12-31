export function paintField(canvas, motion, mobile, { points, edges }) {
  const tau = 2 * Math.PI;
  let c = document.createElement('canvas');
  canvas.replaceWith(c);
  c.width = c.height = 960;
  let ctx = c.getContext('2d');
  const xy = (i) => [edges[i] * 375, (edges[i + 1] * 0.8 + edges[i + 2] * 0.6) * 375];
  const layer = c.cloneNode();
  const cache = layer.getContext('2d');
  const themes = {
    dark: {
      primary: '#669aff',
      secondary: '#ac86ff',
      line: '#beb5ff',
      flow: '#effaff',
      shadow: '#927bff',
      blur: 8,
    },
    light: {
      primary: '#2563eb',
      secondary: '#7c3aed',
      line: '#5457dc',
      flow: '#037e9a',
      shadow: '#4338ca45',
      blur: 2,
    },
  };
  let palette;
  function rebuild(light) {
    palette = light ? themes.light : themes.dark;
    const scale = (mobile ? 1.93 : 1.35) * (light ? 1.18 : 1);
    ctx.clearRect(0, 0, 960, 960);
    ctx.translate(480, 480);
    ctx.rotate(-0.43);
    for (let i = 0; i < points.length; i += 7) {
      ctx.globalAlpha = Math.min(1, points[i + 6] * (light ? 1.35 : mobile ? 1.24 : 1));
      ctx.fillStyle = points[i + 3] > 0.5 ? palette.secondary : palette.primary;
      ctx.fillRect(
        points[i] * 375,
        (points[i + 1] * 0.8 + points[i + 2] * 0.6) * 375,
        points[i + 5] * scale,
        points[i + 5] * scale,
      );
    }
    ctx.globalAlpha = light ? 0.38 : 0.32;
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = light ? 1.45 : 1;
    ctx.beginPath();
    for (let i = 0; i < edges.length; i += 14) {
      ctx.moveTo(...xy(i));
      ctx.lineTo(...xy(i + 7));
    }
    ctx.stroke();
    cache.clearRect(0, 0, 960, 960);
    cache.drawImage(c, 0, 0);
    ctx.resetTransform();
    ctx.globalAlpha = 1;
  }
  let visible = true,
    frame,
    time = 0,
    prev = 0,
    x = 0,
    y = 0;
  c.onpointermove = (e) => {
    const b = c.getBoundingClientRect();
    x = (e.clientX - b.left) / b.width - 0.5;
    y = (e.clientY - b.top) / b.height - 0.5;
  };
  c.onpointerleave = () => (x = y = 0);
  c.style.transition = 'transform .45s ease-out';
  function paint(now = 0) {
    cancelAnimationFrame(frame);
    const light = document.documentElement.dataset.theme === 'light';
    if (palette !== (light ? themes.light : themes.dark)) rebuild(light);
    if (visible && !document.hidden) motion.network?.(time);
    if (!visible || document.hidden || !motion.on) return;
    frame = requestAnimationFrame(paint);
    if (now - prev < 48) return;
    time += Math.min(0.08, (now - prev) / 1000);
    prev = now;
    c.style.transform =
      'perspective(900px) rotateX(' +
      -y * 23 +
      'deg) rotateY(' +
      x * 24 +
      'deg) rotate(' +
      (Math.sin(time * 0.22) * 9 + scrollY * 0.025) +
      'deg)';
    ctx.clearRect(0, 0, 960, 960);
    ctx.drawImage(layer, 0, 0);
    ctx.save();
    ctx.translate(480, 480);
    ctx.rotate(-0.43);
    ctx.fillStyle = palette.flow;
    ctx.shadowColor = palette.shadow;
    ctx.shadowBlur = palette.blur;
    for (let i = 0; i < edges.length; i += 14 * 9) {
      const [a, b] = xy(i),
        [d, e] = xy(i + 7),
        f = (time * 0.42 + i * 0.137) % 1;
      ctx.beginPath();
      ctx.arc(a + (d - a) * f, b + (e - b) * f, 2.6 * Math.sin(f * Math.PI), 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }
  motion.draw = () => paint();
  document.addEventListener('visibilitychange', motion.draw);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    paint();
  }).observe(c);
  paint();
}
