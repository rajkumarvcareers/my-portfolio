export function primitives(mesh) {
  function box() {
    let p = [],
      n = [];
    let faces = [
      [
        [0, 0, 1],
        [
          [-0.5, -0.5, 0.5],
          [0.5, -0.5, 0.5],
          [0.5, 0.5, 0.5],
          [-0.5, 0.5, 0.5],
        ],
      ],
      [
        [0, 0, -1],
        [
          [0.5, -0.5, -0.5],
          [-0.5, -0.5, -0.5],
          [-0.5, 0.5, -0.5],
          [0.5, 0.5, -0.5],
        ],
      ],
      [
        [1, 0, 0],
        [
          [0.5, -0.5, 0.5],
          [0.5, -0.5, -0.5],
          [0.5, 0.5, -0.5],
          [0.5, 0.5, 0.5],
        ],
      ],
      [
        [-1, 0, 0],
        [
          [-0.5, -0.5, -0.5],
          [-0.5, -0.5, 0.5],
          [-0.5, 0.5, 0.5],
          [-0.5, 0.5, -0.5],
        ],
      ],
      [
        [0, 1, 0],
        [
          [-0.5, 0.5, 0.5],
          [0.5, 0.5, 0.5],
          [0.5, 0.5, -0.5],
          [-0.5, 0.5, -0.5],
        ],
      ],
      [
        [0, -1, 0],
        [
          [-0.5, -0.5, -0.5],
          [0.5, -0.5, -0.5],
          [0.5, -0.5, 0.5],
          [-0.5, -0.5, 0.5],
        ],
      ],
    ];
    for (let [no, pts] of faces)
      for (let j of [0, 1, 2, 0, 2, 3]) {
        p.push(...pts[j]);
        n.push(...no);
      }
    return mesh(p, n);
  }
  function cyl() {
    let p = [],
      n = [];
    const tri = (pts, ns) => {
      for (let i = 0; i < 3; i++) {
        p.push(...pts[i]);
        n.push(...ns[i]);
      }
    };
    for (let i = 0; i < (gl ? 32 : 12); i++) {
      let a = (i * 2 * Math.PI) / (gl ? 32 : 12),
        b = ((i + 1) * 2 * Math.PI) / (gl ? 32 : 12),
        na = [Math.cos(a), 0, Math.sin(a)],
        nb = [Math.cos(b), 0, Math.sin(b)],
        A = [na[0] * 0.5, -0.5, na[2] * 0.5],
        B = [nb[0] * 0.5, -0.5, nb[2] * 0.5],
        C = [nb[0] * 0.5, 0.5, nb[2] * 0.5],
        D = [na[0] * 0.5, 0.5, na[2] * 0.5];
      tri([A, B, C], [na, nb, nb]);
      tri([A, C, D], [na, nb, na]);
      tri([[0, 0.5, 0], C, D], Array(3).fill([0, 1, 0]));
      tri([[0, -0.5, 0], A, B], Array(3).fill([0, -1, 0]));
    }
    return mesh(p, n);
  }
  function sphere() {
    let p = [],
      n = [];
    const pt = (a, b) => [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    for (let j = 0; j < (gl ? 12 : 5); j++)
      for (let i = 0; i < (gl ? 20 : 8); i++) {
        let a = (j * Math.PI) / (gl ? 12 : 5),
          b = ((j + 1) * Math.PI) / (gl ? 12 : 5),
          c = (i * 2 * Math.PI) / (gl ? 20 : 8),
          d = ((i + 1) * 2 * Math.PI) / (gl ? 20 : 8);
        for (let q of [pt(a, c), pt(b, c), pt(b, d), pt(a, c), pt(b, d), pt(a, d)]) {
          p.push(...q.map((x) => x * 0.5));
          n.push(...q);
        }
      }
    return mesh(p, n);
  }
  return { cube: box(), tube: cyl(), ball: sphere() };
}
