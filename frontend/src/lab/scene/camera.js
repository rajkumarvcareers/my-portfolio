export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function attachCamera(canvas, inspect) {
  const camera = { yaw: 0.2, pitch: 0.72, distance: 24, projected: [] };
  const zoom = (delta) => (camera.distance = clamp(camera.distance + delta, 11, 40));
  let drag;
  canvas.onpointerdown = (event) => {
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, travel: 0 };
  };
  canvas.onpointermove = ({ clientX: x, clientY: y }) => {
    if (!drag) return;
    const dx = x - drag.x,
      dy = y - drag.y;
    drag = { x, y, travel: drag.travel + Math.abs(dx) + Math.abs(dy) };
    camera.yaw -= dx * 0.007;
    camera.pitch = clamp(camera.pitch + dy * 0.006, 0.12, 1.52);
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = () => {
    const point = drag;
    drag = null;
    if (!point || point.travel >= 6) return;
    const rect = canvas.getBoundingClientRect();
    let best = 65,
      index = -1;
    camera.projected.forEach(([x, y], i) => {
      const distance = Math.hypot(x + rect.left - point.x, y + rect.top - point.y);
      if (distance < best) {
        best = distance;
        index = i;
      }
    });
    if (index >= 0) inspect(index);
  };
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      zoom(event.deltaY * 0.025);
    },
    { passive: false },
  );
  const bind = (id, fn) => (document.getElementById(id).onclick = fn);
  bind('top', () => Object.assign(camera, { pitch: 1.5, yaw: 0 }));
  bind('iso', () => Object.assign(camera, { pitch: 0.72, yaw: 0.2, distance: 24 }));
  bind('zoomIn', () => zoom(-3));
  bind('zoomOut', () => zoom(3));
  bind('full', () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.getElementById('viewport').requestFullscreen?.(),
  );
  return camera;
}
