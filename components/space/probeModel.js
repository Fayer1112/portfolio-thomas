/*
  La sonde, en lignes (repère : x = envergure, y = haut, z = avant ; 1 unité = la largeur du corps).
  Chaque pièce : ses tracés, ses faces à remplir quand elle est mise en avant, son point d'ancrage
  pour la légende, et la direction d'où elle arrive au montage.
*/
const TAU = Math.PI * 2;

const ring = (r, y, n = 36, cx = 0, cz = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (i / n) * TAU; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
});
const box = (x0, x1, y0, y1, z0, z1) => {
  const p = (x, y, z) => [x, y, z];
  return [
    [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), p(x0, y0, z0)],
    [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), p(x0, y1, z0)],
    [p(x0, y0, z0), p(x0, y1, z0)], [p(x1, y0, z0), p(x1, y1, z0)],
    [p(x1, y0, z1), p(x1, y1, z1)], [p(x0, y0, z1), p(x0, y1, z1)],
  ];
};
const spokes = (r0, y0, r1, y1, n, off = 0) => Array.from({ length: n }, (_, i) => {
  const a = off + (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
  return [[r0 * c, y0, r0 * s], [r1 * c, y1, r1 * s]];
});
// bandes d'un solide de révolution : les faces remplies
const lathe = (r0, y0, r1, y1, n = 18) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
  return [[r0 * Math.cos(a), y0, r0 * Math.sin(a)], [r0 * Math.cos(b), y0, r0 * Math.sin(b)], [r1 * Math.cos(b), y1, r1 * Math.sin(b)], [r1 * Math.cos(a), y1, r1 * Math.sin(a)]];
});

// ── Corps : toujours là
const body = {
  lines: [
    ...box(-0.6, 0.6, -0.5, 0.5, -0.6, 0.6),
    ...box(-0.52, 0.52, -0.42, 0.42, 0.6, 0.6).slice(0, 6),
    [[-0.6, 0, -0.6], [-0.6, 0, 0.6]], [[0.6, 0, -0.6], [0.6, 0, 0.6]],
    [[-0.6, -0.5, -0.6], [-0.6, 0.5, 0.6]], [[0.6, -0.5, -0.6], [0.6, 0.5, 0.6]],
    ring(0.5, 0.5), ring(0.3, -0.5),
  ],
};

// ── 1. L'optique : un télescope posé sur le corps
const optic = {
  dir: [0, 1.5, 0], anchor: [0.3, 1.45, 0.25], look: [0, 0.75, 0], zoom: 1.75,
  lines: [
    ...[0.62, 0.68, 0.98, 1.04, 1.38, 1.5].map((y) => ring(0.42, y)),
    ring(0.47, 0.68), ring(0.47, 1.04), ring(0.34, 1.5), ring(0.2, 1.46), ring(0.08, 1.44, 18),
    ...spokes(0.42, 0.62, 0.42, 1.5, 12),
    ...spokes(0.34, 1.5, 0.08, 1.44, 6, 0.3),
    ...spokes(0.5, 0.5, 0.42, 0.68, 8, 0.2),
  ],
  faces: [...lathe(0.42, 0.62, 0.42, 1.5), ...lathe(0.42, 1.5, 0.2, 1.46)],
};

// ── 2. Les panneaux : trois volets par aile, dépliés autour de leurs charnières
const PANELS = 3, PW = 1.05, PD = 0.55, GAP = 0.08, X0 = 0.95;
function wing(side, open) {
  const lines = [], faces = [];
  // plié en accordéon quand open = 0, à plat quand open = 1
  const fold = (1 - open) * 1.35;
  let x = X0, y = 0;
  const at = (u, z, a) => [side * (x + u * Math.cos(a)), y + u * Math.sin(a), z];
  lines.push([[side * 0.6, 0, 0.2], [side * X0, 0, 0.12]], [[side * 0.6, 0, -0.2], [side * X0, 0, -0.12]]);
  for (let k = 0; k < PANELS; k++) {
    const a = k % 2 ? -fold : fold;
    const q = [at(0, -PD, a), at(PW, -PD, a), at(PW, PD, a), at(0, PD, a)];
    lines.push([...q, q[0]]); faces.push(q);
    for (let i = 1; i < 6; i++) lines.push([at((PW * i) / 6, -PD, a), at((PW * i) / 6, PD, a)]);
    for (let i = 1; i < 4; i++) lines.push([at(0, -PD + (2 * PD * i) / 4, a), at(PW, -PD + (2 * PD * i) / 4, a)]);
    x += (PW + GAP) * Math.cos(a); y += PW * Math.sin(a);
    if (k < PANELS - 1) for (const z of [-0.35, 0.35]) lines.push([at(-GAP, z, 0), at(0, z, 0)]);
  }
  return { lines, faces };
}
export const panelsAt = (open) => {
  const l = wing(-1, open), r = wing(1, open);
  return { lines: [...l.lines, ...r.lines], faces: [...l.faces, ...r.faces] };
};
const panels = { dir: [0, 0, 0], anchor: [1.6, 0, -0.55], look: [0, 0, 0], zoom: 0.92, ...panelsAt(1) };

// ── 3. L'ordinateur de bord : une carte et son processeur, au cœur du corps
const CHIP = 0.17;
const TRACES = [
  [[CHIP, 0], [0.3, 0], [0.3, 0.3], [0.42, 0.3]], [[CHIP, -0.1], [0.42, -0.1]],
  [[-CHIP, 0.05], [-0.3, 0.05], [-0.3, -0.32], [-0.42, -0.32]], [[-CHIP, 0.12], [-0.42, 0.12]],
  [[0.05, CHIP], [0.05, 0.42]], [[-0.08, CHIP], [-0.08, 0.3], [-0.3, 0.3], [-0.3, 0.42]],
  [[0, -CHIP], [0, -0.3], [0.22, -0.3], [0.22, -0.42]], [[-0.1, -CHIP], [-0.1, -0.42]],
].map((t) => t.map(([x, z]) => [x, 0.05, z]));
const computer = {
  dir: [0, 0, 1.9], anchor: [0.42, 0.05, 0.42], look: [0, 0, 0.05], zoom: 2.15,
  lines: [
    ...box(-0.46, 0.46, -0.03, 0.03, -0.46, 0.46), ...box(-CHIP, CHIP, 0.03, 0.13, -CHIP, CHIP),
    [[-0.1, 0.13, -0.1], [0.1, 0.13, -0.1], [0.1, 0.13, 0.1], [-0.1, 0.13, 0.1], [-0.1, 0.13, -0.1]],
    ...TRACES,
  ],
  faces: [
    [[-0.46, 0.03, -0.46], [0.46, 0.03, -0.46], [0.46, 0.03, 0.46], [-0.46, 0.03, 0.46]],
    [[-CHIP, 0.13, -CHIP], [CHIP, 0.13, -CHIP], [CHIP, 0.13, CHIP], [-CHIP, 0.13, CHIP]],
  ],
  traces: TRACES,
};

// ── 4. Le propulseur : deux réservoirs annulaires et une tuyère
const BELL = [[0.14, -0.72], [0.18, -0.8], [0.27, -0.95], [0.36, -1.12], [0.42, -1.3]];
const thruster = {
  dir: [0, -1.4, 0], anchor: [0.4, -1.2, 0.2], look: [0, -0.75, 0], zoom: 1.75, exit: -1.3,
  lines: [
    ring(0.3, -0.5), ring(0.3, -0.62), ring(0.14, -0.66), ...BELL.map(([r, y]) => ring(r, y)),
    ...spokes(0.3, -0.5, 0.3, -0.62, 10), ...spokes(0.3, -0.62, 0.14, -0.72, 10),
    ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return BELL.map(([r, y]) => [r * Math.cos(a), y, r * Math.sin(a)]); }),
  ],
  faces: [...lathe(0.3, -0.5, 0.3, -0.62), ...BELL.slice(1).flatMap(([r, y], i) => lathe(BELL[i][0], BELL[i][1], r, y))],
};

// ── 5. L'antenne : une parabole tournée vers l'avant
const DISH = [0, 0.18, 0.36, 0.52, 0.64], DZ = (r) => 1.02 + r * r * 0.75, DY = 0.62;
const dishPt = (r, a) => [r * Math.cos(a), DY + r * Math.sin(a), DZ(r)];
const antenna = {
  dir: [0, 0.7, 1.7], anchor: [-0.45, DY + 0.45, DZ(0.64)], look: [0, 0.45, 0.8], zoom: 1.7, feed: [0, DY, 1.62],
  lines: [
    ...DISH.slice(1).map((r) => Array.from({ length: 37 }, (_, i) => dishPt(r, (i / 36) * TAU))),
    ...Array.from({ length: 12 }, (_, i) => DISH.map((r) => dishPt(r, (i / 12) * TAU))),
    ...[0.5, 2.6, 4.7].map((a) => [dishPt(0.52, a), [0, DY, 1.62]]),
    [[0, 0.3, 0.6], [0, DY, 1.02]], [[0.2, 0.3, 0.6], [0, DY, 1.02]], [[-0.2, 0.3, 0.6], [0, DY, 1.02]],
  ],
  faces: DISH.slice(1).flatMap((r, k) => Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * TAU, b = ((i + 1) / 18) * TAU; return [dishPt(DISH[k], a), dishPt(DISH[k], b), dishPt(r, b), dishPt(r, a)];
  })),
};

export const BODY = body;
export const PARTS = [
  { id: "optique", means: "L'optique, c'est ma curiosité.", ...optic },
  { id: "panneaux", means: "Les panneaux, ce sont mes projets.", ...panels },
  { id: "ordinateur", means: "L'ordinateur de bord, c'est l'IA.", ...computer },
  { id: "propulseur", means: "Le propulseur, c'est mon parcours.", ...thruster },
  { id: "antenne", means: "L'antenne, c'est la parole des équipes.", ...antenna },
];
