import { colors, metal, plate, dark, col } from './materials';
export function machineRenderer(draw, { cube, tube, ball }, positions) {
  return function machine(i, t, current, finished) {
    let [x, z] = positions[i],
      c = colors[i],
      active = i === current && !finished,
      em = active ? 0.48 : 0;
    const block = (dx, y, dz, s, color = metal, g = 0, a = 0) =>
        draw(cube, [x + dx, y, z + dz], s, color, g, a),
      cylinder = (dx, y, dz, s, color = c, g = 0) => draw(tube, [x + dx, y, z + dz], s, color, g),
      sphere = (dx, y, dz, s, color = c, g = 0) => draw(ball, [x + dx, y, z + dz], s, color, g);
    block(0, 0.08, 0, [3.15, 0.32, 3.25], plate);
    block(0, 0.29, 0, [2.8, 0.12, 2.9], dark);
    block(0, 0.36, 1.43, [2.75, 0.08, 0.06], c, em + 0.15);
    block(0, 0.36, -1.43, [2.75, 0.08, 0.06], c, em + 0.15);
    switch (i) {
      case 0:
        block(0, 0.75, 0, [2.1, 0.7, 2], metal);
        for (let n = 0; n < 5; n++) {
          let shift = active ? Math.sin(t * 3 + n) * 0.18 : 0;
          block(shift, 1.16 + n * 0.13, -0.25, [1.65, 0.075, 1.28], col('dce8eb'), 0.06, -0.05 * n);
          block(shift, 1.21 + n * 0.13, 0.13, [1.1, 0.025, 0.04], dark);
        }
        block(0, 1.01, 1, [1.7, 0.14, 0.12], c, 0.4);
        break;
      case 1:
        block(0, 1.0, 0, [2.35, 1.2, 1.8], dark);
        for (let j = -1; j <= 1; j++) {
          block(j * 0.85, 1.7, 0, [0.68, 0.32, 1.4], c, em);
          for (let r = 0; r < 3; r++)
            block(j * 0.85, 0.7 + r * 0.28, 0.93, [0.58, 0.11, 0.09], metal);
        }
        block(0, 1.97, 0, [2.35, 0.14, 1.8], metal);
        break;
      case 2:
        cylinder(0, 0.55, 0, [2.2, 0.4, 2.2], metal);
        cylinder(0, 1.93, 0, [2.2, 0.25, 2.2], metal);
        for (let j = 0; j < 32; j++) {
          let a = j * 2.399 + t * 0.35 * (active ? 2 : 1),
            r = 0.28 + (j % 5) * 0.15;
          sphere(
            Math.cos(a) * r,
            0.78 + (j % 7) * 0.15,
            Math.sin(a) * r,
            [0.12, 0.12, 0.12],
            c,
            0.5 + em,
          );
        }
        for (let a of [-1, 1]) block(a * 0.95, 1.27, 0, [0.13, 1.2, 0.13], metal);
        break;
      case 3:
        for (let j = 0; j < 3; j++) {
          let dx = (j - 1) * 0.8;
          cylinder(dx, 1.0, 0, [0.72, 1.5, 0.88], dark);
          for (let k = 0; k < 4; k++)
            cylinder(dx, 0.48 + k * 0.43, 0, [0.86, 0.09, 1.01], c, 0.22 + em);
          cylinder(dx, 1.79, 0, [0.73, 0.12, 0.87], metal);
        }
        break;
      case 4:
        block(0, 0.85, 0, [2.0, 1.0, 1.8], metal);
        block(0, 1.15, 0.96, [1.65, 0.56, 0.08], dark);
        for (let j = 0; j < 9; j++)
          block(-0.65 + j * 0.16, 1.12, 0.99, [0.08, 0.12 + (j % 3) * 0.07, 0.07], c, 0.3 + em);
        block(0, 1.63, 0, [2.1, 0.15, 1.9], metal);
        break;
      case 5:
        cylinder(0, 0.55, 0, [2.3, 0.4, 2.3], metal);
        for (let k = 0; k < 4; k++) {
          let a = (k * Math.PI) / 2 + t * 0.25;
          cylinder(Math.cos(a) * 0.7, 1.0, Math.sin(a) * 0.7, [0.56, 0.7, 0.56], dark);
          sphere(
            Math.cos(a) * 0.7,
            1.57 + (active ? Math.sin(t * 3 + k) * 0.15 : 0),
            Math.sin(a) * 0.7,
            [0.37, 0.37, 0.37],
            c,
            0.35 + em,
          );
        }
        sphere(0, 1.27, 0, [0.64, 0.64, 0.64], col('9af7dc'), 0.5);
        break;
      case 6:
        block(0, 0.57, 0, [2.25, 0.4, 2.0], metal);
        for (let j = 0; j < 5; j++) {
          block(
            0,
            0.92 + j * 0.25,
            0,
            [1.9 - j * 0.15, 0.12, 1.55 - j * 0.1],
            j % 2 ? dark : c,
            em + 0.08,
          );
          for (let k = 0; k < 4; k++)
            sphere(-0.65 + k * 0.43, 1.0 + j * 0.25, 0.68 - j * 0.04, [0.1, 0.1, 0.1], c, 0.4 + em);
        }
        sphere(0, 2.15, 0, [0.32, 0.32, 0.32], c, 0.55 + em);
        break;
      case 7:
        block(0, 0.7, 0, [1.8, 0.6, 1.6], metal);
        block(0, 1.45, 0, [2.0, 1.0, 0.2], dark);
        block(0, 1.48, 0.13, [1.78, 0.77, 0.1], col('224764'));
        for (let j = 0; j < 4; j++)
          block(
            -0.2 + (j % 2) * 0.16,
            1.72 - j * 0.17,
            0.21,
            [1.12 - (j % 2) * 0.32, 0.045, 0.04],
            c,
            0.3 + em,
          );
        block(0, 2.01, 0, [2.1, 0.1, 0.26], c, 0.18);
        break;
    }
    if (active) {
      block(-1.35, 0.42, 1.27, [0.14, 0.13, 0.14], c, 0.7);
      block(1.35, 0.42, 1.27, [0.14, 0.13, 0.14], c, 0.7);
    }
  };
}
