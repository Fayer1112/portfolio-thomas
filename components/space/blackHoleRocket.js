/*
  Trajectoire de la fusée dans la séquence du trou noir, pilotée par la même progression p (0 → 1)
  que les images Blender. Repères des images : 1–48 approche du trou, 55–75 noir,
  80–105 tunnel, 105–120 sortie.
    A. 0,00 → 0,24 : arrive par la gauche, entièrement visible, nez vers la droite
    B. 0,24 → 0,42 : spirale vers l'horizon, rétrécit et disparaît dedans
    C. 0,42 → 0,72 : invisible (noir)
    D. 0,72 → 0,88 : réapparaît au fond du tunnel et grandit, nez vers le bas
    E. 0,88 → 1,00 : file vers le bas de l'écran et sort du champ
  Pose : x, y en fraction de la scène depuis son centre (+ xl, yl en longueurs de fusée),
  r en degrés (0 = nez en haut, 90 = nez à droite), s échelle, o opacité.
*/
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);

export const HIDDEN = Object.freeze({ x: 0, y: 0, xl: 0, r: 0, s: 1, o: 0 });

export function rocketPose(p) {
  if (!(p > 0)) return HIDDEN;
  if (p < 0.24) {
    const t = smooth(seg(p, 0, 0.24));
    return { x: lerp(-0.5, -0.16, t), xl: lerp(-0.7, 0, t), y: lerp(0.1, 0.01, t) - Math.sin(t * Math.PI) * 0.05, r: lerp(72, 95, t), s: lerp(1, 0.8, t), o: 1 };
  }
  if (p < 0.42) {
    const t = seg(p, 0.24, 0.42), e = t * t;
    const ang = lerp(Math.PI, Math.PI * 2.2, e), rad = lerp(0.16, 0, e);
    return { x: Math.cos(ang) * rad, xl: 0, y: Math.sin(ang) * rad * 0.45 + 0.01 * (1 - e), r: lerp(95, 330, e), s: lerp(0.8, 0.04, e), o: t > 0.85 ? 1 - (t - 0.85) / 0.15 : 1 };
  }
  if (p < 0.72) return HIDDEN;
  if (p < 0.88) {
    const t = smooth(seg(p, 0.72, 0.88));
    return { x: Math.sin(t * Math.PI * 1.5) * 0.035, xl: 0, y: lerp(-0.02, 0.05, t), r: lerp(210, 180, t), s: lerp(0.06, 0.55, t), o: Math.min(1, t * 4) };
  }
  const t = seg(p, 0.88, 1), e = t * t;
  return { x: lerp(0.035 * Math.sin(Math.PI * 1.5), 0.02, t), xl: 0, y: lerp(0.05, 0.56, e), yl: e * 0.8, r: 180, s: lerp(0.55, 1.1, t), o: 1 };
}

// La fusée a son origine au centre de la scène (left/top 50 %, transform-origin 0 0) :
// on la centre sur elle-même, puis échelle, rotation et déplacement.
export function rocketTransform(pose, w, h, len) {
  const x = pose.x * w + pose.xl * len;
  const y = pose.y * h + (pose.yl || 0) * len;
  return `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${pose.r.toFixed(2)}deg) scale(${pose.s.toFixed(3)}) translate(-50%,-50%)`;
}
