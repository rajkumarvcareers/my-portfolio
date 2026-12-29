import { attachCamera, clamp } from './camera';
import { vsub, dot, norm, mul, perspective, look, transform } from './math';
import { primitives } from './geometry';
import { vs, fs } from './shaders';
import { machineRenderer } from './machines';
import { col, colors } from './materials';
export function mountScene(canvas, labels, inspect, state) {
  const camera = attachCamera(canvas, inspect);
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  const ctx = gl ? null : canvas.getContext('2d');
  if (!gl && !ctx) {
    document.getElementById('fallback').hidden = false;
    return;
  }
  const positions = [
    [-6, -2.5],
    [-2, -2.5],
    [2, -2.5],
    [6, -2.5],
    [6, 2.5],
    [2, 2.5],
    [-2, 2.5],
    [-6, 2.5],
  ];
  function shader(type, src) {
    let sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  let program,
    ap,
    an,
    u = {};
  if (gl) {
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    ap = gl.getAttribLocation(program, 'aPos');
    an = gl.getAttribLocation(program, 'aNormal');
    ['VP', 'Scale', 'Translate', 'Angle', 'Color', 'Glow'].forEach(
      (k) => (u[k] = gl.getUniformLocation(program, 'u' + k)),
    );
    gl.enableVertexAttribArray(ap);
    gl.enableVertexAttribArray(an);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
  }
  function mesh(positions, normals) {
    if (!gl) return { positions, normals };
    const make = (a) => {
      let b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
      return b;
    };
    return { p: make(positions), n: make(normals), count: positions.length / 3 };
  }
  const shapes = primitives(mesh),
    { cube, ball } = shapes;
  const machine = machineRenderer(draw, shapes, positions);
  let triangles = [],
    softVP,
    softW,
    softH,
    softEye;
  function draw(m, p, s, c, glow = 0, a = 0) {
    if (!gl) {
      let ca = Math.cos(a),
        sa = Math.sin(a),
        rot = (v) => [ca * v[0] + sa * v[2], v[1], -sa * v[0] + ca * v[2]],
        light = norm([-0.5, 1, 0.7]);
      for (let i = 0; i < m.positions.length; i += 9) {
        let pts = [],
          world = [];
        for (let j = 0; j < 3; j++) {
          let v = rot([
            m.positions[i + j * 3] * s[0],
            m.positions[i + j * 3 + 1] * s[1],
            m.positions[i + j * 3 + 2] * s[2],
          ]).map((x, k) => x + p[k]);
          world.push(v);
          let q = transform(softVP, v);
          pts.push([
            ((q[0] / q[3]) * 0.5 + 0.5) * softW,
            (0.5 - (q[1] / q[3]) * 0.5) * softH,
            q[2] / q[3],
          ]);
        }
        let normal = norm(
          rot([m.normals[i] / s[0], m.normals[i + 1] / s[1], m.normals[i + 2] / s[2]]),
        );
        if (dot(normal, vsub(softEye, world[0])) < 0) continue;
        let bright = 0.46 + 0.54 * Math.max(0, dot(normal, light)) + glow,
          fill = 'rgb(' + c.map((x) => Math.round(clamp(x * bright, 0, 1) * 255)).join(',') + ')';
        triangles.push({ pts, z: pts.reduce((sum, q) => sum + q[2], 0) / 3, fill });
      }
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.p);
    gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.n);
    gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(u.Translate, p);
    gl.uniform3fv(u.Scale, s);
    gl.uniform3fv(u.Color, c);
    gl.uniform1f(u.Glow, glow);
    gl.uniform1f(u.Angle, a);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }
  function segment(a, b, c, glow = 0) {
    let dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz);
    draw(
      cube,
      [(a[0] + b[0]) / 2, 0.29, (a[1] + b[1]) / 2],
      [l, 0.09, 0.24],
      c,
      glow,
      -Math.atan2(dz, dx),
    );
  }
  function render(now) {
    const { current, finished, paused, stageStart } = state;
    const { yaw, pitch, distance } = camera;
    let t = now / 1000,
      dpr = Math.min(devicePixelRatio || 1, 1.6),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) {
      requestAnimationFrame(render);
      return;
    }
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    if (gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    } else {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      triangles = [];
    }
    let aspect = w / h,
      dist = distance * Math.max(1, 1.15 / aspect),
      eye = [
        Math.sin(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      ],
      vp = mul(perspective(0.76, aspect, 0.1, 100), look(eye, [0, 0.25, 0]));
    if (gl) gl.uniformMatrix4fv(u.VP, false, vp);
    else {
      softVP = vp;
      softW = w;
      softH = h;
      softEye = eye;
    }
    draw(cube, [0, -0.47, 0], [17.8, 0.5, 10.7], col('172b3d'));
    draw(cube, [0, -0.18, 0], [17.4, 0.1, 10.3], col('223b51'));
    for (let x = -8; x <= 8; x++) draw(cube, [x, -0.11, 0], [0.018, 0.012, 10], col('345169'));
    for (let z = -5; z <= 5; z++) draw(cube, [0, -0.105, z], [17, 0.012, 0.018], col('345169'));
    for (let i = 0; i < 7; i++) {
      let a = positions[i],
        b = positions[i + 1],
        active = i === current - 1 && !finished;
      segment(a, b, col('344f66'));
      segment(a, b, active ? colors[i] : col('4c8191'), active ? 0.4 : 0);
      for (let j = 0; j < 4; j++) {
        let f = ((paused ? stageStart / 1000 : t) * 0.7 + j / 4) % 1;
        if (active || finished || i < current) {
          draw(
            ball,
            [a[0] + (b[0] - a[0]) * f, 0.44, a[1] + (b[1] - a[1]) * f],
            [0.17, 0.17, 0.17],
            colors[i],
            0.8,
          );
        }
      }
    }
    for (let i = 0; i < 8; i++) machine(i, paused ? stageStart / 1000 : t, current, finished);
    if (!gl) {
      triangles.sort((a, b) => b.z - a.z);
      for (const tri of triangles) {
        ctx.beginPath();
        ctx.moveTo(tri.pts[0][0], tri.pts[0][1]);
        ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
        ctx.lineTo(tri.pts[2][0], tri.pts[2][1]);
        ctx.closePath();
        ctx.fillStyle = tri.fill;
        ctx.strokeStyle = tri.fill;
        ctx.lineWidth = 0.65;
        ctx.fill();
        ctx.stroke();
      }
    }
    camera.projected = positions.map(([x, z], i) => {
      let p = transform(vp, [x, 2.5, z]),
        px = ((p[0] / p[3]) * 0.5 + 0.5) * w,
        py = (0.5 - (p[1] / p[3]) * 0.5) * h;
      labels[i].style.left = px + 'px';
      labels[i].style.top = py + 'px';
      labels[i].style.visibility = p[3] > 0 ? 'visible' : 'hidden';
      let q = transform(vp, [x, 1, z]);
      return [((q[0] / q[3]) * 0.5 + 0.5) * w, (0.5 - (q[1] / q[3]) * 0.5) * h];
    });
    if (gl) requestAnimationFrame(render);
    else setTimeout(() => requestAnimationFrame(render), 44);
  }
  requestAnimationFrame(render);
}
