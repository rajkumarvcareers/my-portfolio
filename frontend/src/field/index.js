import { sampleField } from './geometry';
import { paintField } from './fallback';
import VERTEX_SHADER from './vertex_shader.glsl';
import FRAGMENT_SHADER from './fragment_shader.glsl';
export function render(canvas, motion) {
  const mobile = innerWidth < 760,
    low = mobile || navigator.hardwareConcurrency < 5;
  const { points, edges } = sampleField(mobile, low);
  const fallback = () => paintField(canvas, motion, mobile, { points, edges });
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
  });
  if (!gl) return fallback();
  const program = gl.createProgram();
  function shader(type, src) {
    let s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  try {
    shader(gl.VERTEX_SHADER, VERTEX_SHADER);
    shader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('link');
  } catch (e) {
    fallback();
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  const data = new Float32Array(edges.length + points.length);
  data.set(edges);
  data.set(points, edges.length);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (let [name, count, offset] of [
    ['p', 3, 0],
    ['info', 4, 12],
  ]) {
    let l = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, count, gl.FLOAT, false, 28, offset);
  }
  const loc = Object.fromEntries(
    ['t', 'mouse', 'dpr', 'scroll', 'line', 'light'].map((k) => [
      k,
      gl.getUniformLocation(program, k),
    ]),
  );
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    t = 0,
    last = 0,
    id,
    show = true;
  canvas.onpointermove = (e) => {
    let b = canvas.getBoundingClientRect();
    tx = (2 * (e.clientX - b.left)) / b.width - 1;
    ty = 1 - (2 * (e.clientY - b.top)) / b.height;
  };
  canvas.onpointerleave = () => (tx = ty = 0);
  function draw(now = 0) {
    cancelAnimationFrame(id);
    if (!show || document.hidden) return;
    if (motion.on) id = requestAnimationFrame(draw);
    if (now && now - last < (low ? 32 : 16)) return;
    if (motion.on && now) t += Math.min(0.05, (now - last) / 1000);
    last = now;
    let light = +(document.documentElement.dataset.theme === 'light');
    if (light) {
      // Composite once onto a cool, opaque ground. The existing radial
      // mask blends the edges into the hero without squaring point alpha.
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(242 / 255, 244 / 255, 1, 1);
    } else {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.clearColor(0, 0, 0, 0);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    x += (tx - x) * 0.065;
    y += (ty - y) * 0.065;
    gl.uniform2f(loc.mouse, x, y);
    gl.uniform1f(loc.t, t);
    gl.uniform1f(loc.light, light);
    gl.uniform1f(loc.scroll, motion.on ? Math.min(scrollY / 700, 1) : 0);
    gl.uniform1f(loc.dpr, canvas.width / (mobile ? 415 : 560));
    gl.uniform1f(loc.line, 1);
    gl.drawArrays(gl.LINES, 0, edges.length / 7);
    gl.uniform1f(loc.line, 0);
    gl.drawArrays(gl.POINTS, edges.length / 7, points.length / 7);
  }
  new ResizeObserver(() => {
    canvas.width = canvas.height = Math.min(
      mobile ? 1100 : low ? 850 : 1550,
      canvas.clientWidth *
        (mobile ? Math.min(3, Math.max(2, devicePixelRatio)) : Math.min(2, devicePixelRatio)),
    );
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([e]) => {
    show = e.isIntersecting;
    draw();
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => draw());
  motion.draw = () => draw();
  draw();
}
