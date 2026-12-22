"use client";
import React, { useEffect, useRef } from "react";

/*
  PlanetGL — planète en temps réel (WebGL 1, aucune dépendance).
  Lancer de rayons dans le fragment shader : une sphère + (option) un anneau plan,
  éclairés par LA lumière du site (le soleil, en haut à droite). Ombre de l'anneau
  sur la planète et de la planète sur l'anneau.

  Surface et anneau : une texture en niveaux de gris cuite avec les mêmes bruits et le même
  profil de cratère que les roches du site (public/3d/planete), quatre bandes superposées :
  pente est-ouest, pente nord-sud, couleur du sol, matière de l'anneau (angle × rayon).
  Deux lumières, comme sur les roches : violette à droite, chaude à gauche.
  Rotation propre : 1 tour en `period` secondes. Parallaxe : souris + scroll, amortie.
  Mouvement réduit / pas de WebGL : une seule image fixe, rien ne bouge.
  En pause hors écran et onglet caché.
*/

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
#ifdef GL_OES_standard_derivatives
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
varying vec2 v;
uniform vec2 uRes;
uniform float uRot;      // rotation propre (radians)
uniform float uTilt;     // inclinaison de l'axe / de l'anneau (radians)
uniform float uView;     // élévation de la caméra (radians)
uniform float uRing;     // 0 ou 1
uniform sampler2D uTex;
uniform float uRelief;   // force du relief
uniform vec3 uLight;     // lumière principale, violette (normalisée)
uniform vec3 uWarm;      // seconde lumière, chaude, à l'opposé
uniform vec3 cDeep; uniform vec3 cMid;   // sol sombre, sol clair
uniform vec3 cHi; uniform vec3 cRim; uniform vec3 cSun;   // lumière principale, contre-jour, lumière chaude
uniform float uScale;    // rayon de la planète en unités écran
uniform float uBody;     // 1 : planète visible ; 0 : anneau seul (la planète du hero vient s'y loger)
uniform float uHole;     // la sphère, même invisible, masque l'arrière de l'anneau (0..1)
uniform float uRingVis;  // opacité de l'anneau (0 : seule son ombre est portée)
uniform float uShadow;   // force de l'ombre de l'anneau sur la planète

mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}

// bande k de l'atlas ; on s'écarte des bords pour ne pas lire la bande voisine
float band(float u,float y,float k){return texture2D(uTex,vec2(u,(clamp(y,.006,.994)+k)*.25)).r;}
float slope(float t){float x=clamp(2.*t-1.,-.985,.985);return .55*log((1.+x)/(1.-x));}
// longitude sans couture : on garde la version dont la dérivée est continue
float wrapU(float x){
  float a=fract(x);
  #ifdef GL_OES_standard_derivatives
  float b=fract(x+.5)-.5; a=fwidth(a)<=fwidth(b)+1e-5?a:b;
  #endif
  return a;
}

void main(){
  vec2 uv=v*vec2(uRes.x/uRes.y,1.)/uScale;
  // caméra orthographique légèrement plongeante
  mat3 cam=rx(uView);
  vec3 ro=cam*vec3(uv,-6.), rd=cam*vec3(0,0,1);
  mat3 tilt=rz(uTilt), mat3T=rz(-uTilt);
  vec3 nrm=tilt*vec3(0,1,0);          // normale de l'anneau = axe de la planète
  vec3 L=normalize(uLight);

  vec4 col=vec4(0.);
  // taille d'un pixel en unités planète : sert à lisser tous les bords (anti-crénelage analytique)
  float px=2./(uRes.y*uScale);
  // ── sphère : couverture du pixel selon la distance au limbe, pas un test tout-ou-rien
  float b=dot(ro,rd), c=dot(ro,ro)-1., d=b*b-c;
  float D=sqrt(max(dot(ro,ro)-b*b,0.));
  float cov=clamp((1.-D)/px+.5,0.,1.);
  float tS=cov>0.?-b-sqrt(max(d,0.)):1e9;
  // ── anneau
  float tR=1e9; vec3 pR;
  if(uRing>.5){
    float dn=dot(rd,nrm);
    if(abs(dn)>1e-4){ float t=-dot(ro,nrm)/dn; vec3 p=ro+rd*t; float r=length(p);
      if(t>0. && r>1.3 && r<2.4){ tR=t; pR=p; } }
  }
  // planète
  vec4 planet=vec4(0.);
  if(tS<1e8){
    vec3 p=ro+rd*tS, N=normalize(p);
    if(d<=0.) N=normalize(ro+rd*(-b));
    vec3 q=mat3T*N;
    float lo=atan(q.z,q.x), la=asin(clamp(q.y,-1.,1.));
    float u=wrapU((lo+uRot)/6.2831853), y=.5-la/3.1415926;
    float g=band(u,y,2.);
    // relief : la normale suit les pentes du sol
    vec3 E=vec3(-sin(lo),0.,cos(lo)), No=vec3(-sin(la)*cos(lo),cos(la),-sin(la)*sin(lo));
    vec3 M=tilt*normalize(q-(E*slope(band(u,y,0.))+No*slope(band(u,y,1.)))*uRelief);
    vec3 base=mix(cDeep*cDeep,cMid*cMid,smoothstep(.22,.92,g))*(.55+.9*g);
    float nl=dot(N,L), nw=dot(N,uWarm);
    float key=max(dot(M,L),0.)*smoothstep(-.06,.16,nl);
    float warm=max(dot(M,uWarm),0.)*smoothstep(-.06,.2,nw);
    // ombre de l'anneau sur la planète : elle suit ses sillons
    float sh=1.;
    if(uRing>.5){ float dn=dot(L,nrm); if(abs(dn)>1e-4){ float t=-dot(p,nrm)/dn; vec3 s=p+L*t; float r=length(s);
      if(t>0.) sh=1.-.8*uShadow*smoothstep(1.35,1.42,r)*(1.-smoothstep(2.3,2.35,r)); } }
    vec3 lit=base*(cHi*cHi*key*sh*2.6+cSun*cSun*warm*1.25+cRim*cRim*.035);
    float fres=pow(1.-max(dot(N,-rd),0.),4.);
    lit+=cRim*cRim*fres*smoothstep(-.35,.5,nl)*.75+cSun*cSun*fres*smoothstep(0.,.7,nw)*.22;   // liseré de contre-jour
    lit=sqrt(lit/(1.+lit*.35));
    planet=vec4(lit,1.)*cov;
  }
  vec4 ring=vec4(0.);
  if(tR<1e8){
    float r=length(pR);
    float k=r-1.35;
    vec3 qr=mat3T*pR;
    // chaque orbite tourne à sa vitesse : l'intérieur va un peu plus vite
    float a=k>0.&&k<1.?band(wrapU((atan(qr.z,qr.x)+uRot*.35)/6.2831853),k,3.):0.;
    float fw=px*3.;
    #ifdef GL_OES_standard_derivatives
    fw=fwidth(k);
    #endif
    float e=max(fw,.004);
    a*=smoothstep(0.,max(.03,e*1.5),k)*smoothstep(1.,min(.97,1.-e*1.5),k);
    // ombre de la planète sur l'anneau
    float bb=dot(pR,L); float Ds=sqrt(max(dot(pR,pR)-bb*bb,0.));
    float sh=(-bb>0.)?smoothstep(1.-.03,1.+.05,Ds):1.;
    float side=smoothstep(-1.9,1.5,dot(pR,normalize(vec3(L.x,0.,L.z))));   // violet côté soleil, chaud à l'opposé
    vec3 rc=mix(cDeep*cDeep,cMid*cMid,.45+.55*a)*(mix(cSun*cSun*.62,cHi*cHi*1.15,side)*(.05+.95*sh)*(.35+1.25*a));
    rc=sqrt(rc);
    a=min(1.,a*1.25);
    a*=uRingVis;
    ring=vec4(rc*a,a);
  }
  // composition dans l'ordre de profondeur (prémultiplié)
  vec4 body=planet*uBody;
  float occ=planet.a*max(uBody,uHole);
  if(tR<tS){ col=ring+body*(1.-ring.a); } else { col=body+ring*(1.-occ); }
  gl_FragColor=col;
}`;

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// Sol neutre, comme les roches ; la couleur vient des lumières (tons des tokens brand et energy)
export const PALETTES = {
  violet: { deep: "#33293D", mid: "#B3A4C0", hi: "#BBA2FF", rim: "#8B5CF6", sun: "#FF8B4A" },
  dusk:   { deep: "#2C2336", mid: "#A596B3", hi: "#AE92FA", rim: "#7C3AED", sun: "#FF8240" },
};

// horloge commune : deux planètes de même période tournent en phase (raccord du vol hero → Présentation)
let T0 = 0;
const clock = () => (T0 || (T0 = performance.now()));

export const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function PlanetGL({
  className, style,
  ring = false, tilt = -0.24, view = 0.16, scale = 0.9,
  period = 110, palette = "violet", detail = "fin",
  parallax = 10, scrollParallax = 0.06,
  fallback, onReady, label,
  driver, wake,
}) {
  // driver(o, api) : appelé à chaque image, peut déplacer/mettre à l'échelle la planète et régler ses uniforms.
  // wake() : vrai si la planète doit tourner même hors écran (elle est en train d'y entrer par transformation).
  const driverRef = useRef(driver); driverRef.current = driver;
  const wakeRef = useRef(wake); wakeRef.current = wake;
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const fbRef = useRef(null);
  useEffect(() => {
    const wrap = wrapRef.current, cv = canvasRef.current;
    if (!wrap || !cv) return;
    const still = reducedMotion();
    const coarse = !!window.matchMedia?.("(pointer: coarse)").matches;
    let gl = null;
    try { gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false /* bords déjà lissés dans le shader : le MSAA ne servait à rien */ }); } catch { gl = null; }
    gl?.getExtension("OES_standard_derivatives");
    if (!gl) { cv.style.display = "none"; if (fbRef.current) fbRef.current.style.display = "block"; onReady?.(); return; }

    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) {
      console.warn("[PlanetGL]", e); cv.style.display = "none"; if (fbRef.current) fbRef.current.style.display = "block"; onReady?.(); return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (k) => gl.getUniformLocation(prog, k);
    const pal = PALETTES[palette] || PALETTES.violet;
    gl.uniform3fv(U("cDeep"), hex(pal.deep)); gl.uniform3fv(U("cMid"), hex(pal.mid)); gl.uniform3fv(U("cHi"), hex(pal.hi));
    gl.uniform3fv(U("cRim"), hex(pal.rim)); gl.uniform3fv(U("cSun"), hex(pal.sun));
    // lumière principale en haut à droite, légèrement devant ; la chaude rase le bord gauche
    const dir = (k, v) => { const n = Math.hypot(...v); gl.uniform3f(U(k), v[0] / n, v[1] / n, v[2] / n); };
    dir("uLight", [0.88, 0.3, -0.02]); dir("uWarm", [-0.94, -0.22, 0.04]);
    gl.uniform1f(U("uRelief"), 1);
    gl.uniform1f(U("uTilt"), tilt); gl.uniform1f(U("uView"), view); gl.uniform1f(U("uRing"), ring ? 1 : 0);
    gl.uniform1f(U("uScale"), scale);
    gl.uniform1f(U("uBody"), 1); gl.uniform1f(U("uHole"), 0); gl.uniform1f(U("uRingVis"), 1); gl.uniform1f(U("uShadow"), 1);
    const ucache = {};
    const api = {
      wrap, pal,
      f1: (k, v) => { if (ucache[k] !== v) { ucache[k] = v; gl.uniform1f(U(k), v); } },
      f3: (k, a) => gl.uniform3fv(U(k), a),
      prev: { x: 0, y: 0, s: 1 },
    };
    const uRes = U("uRes"), uRot = U("uRot");

    let alive = true, visible = false, raf = 0, drawn = false;
    let ready = false;   // rien à l'écran tant que la texture n'est pas là
    const draw = (rot) => {
      if (!ready) return;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, cv.width, cv.height);
      gl.uniform1f(uRot, rot);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!drawn) { drawn = true; wrap.classList.add("is-ready"); onReady?.(); }
    };

    const img = new Image(); img.decoding = "async";
    img.onload = () => {
      if (!alive) return;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      // l'anneau est vu presque par la tranche : le filtrage anisotrope garde ses sillons nets
      const an = gl.getExtension("EXT_texture_filter_anisotropic");
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      ready = true;
      draw(0.9);
    };
    img.onerror = () => { cv.style.display = "none"; if (fbRef.current) fbRef.current.style.display = "block"; onReady?.(); };
    img.src = `/3d/planete/surface-${detail === "fin" && !coarse ? 2048 : 1024}.webp`;

    const resize = () => {
      // surface douce : 1,5 suffit (44 % de pixels en moins qu'à 2) ; 1 sur écran tactile (GPU de téléphone)
      const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1 : 1.5);
      const w = Math.round(cv.clientWidth * dpr), hh = Math.round(cv.clientHeight * dpr);
      if (w && hh && (w !== cv.width || hh !== cv.height)) {
        cv.width = w; cv.height = hh;
        if (!still) driverRef.current?.({ x: 0, y: 0, s: 1, init: true }, api);
        if (still || !visible) draw(0.9);
      }
    };
    const ro = new ResizeObserver(resize); ro.observe(cv); resize();

    // parallaxe : cible (souris + scroll) → position amortie
    const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    const onMove = (e) => { target.x = (e.clientX / window.innerWidth - 0.5) * 2; target.y = (e.clientY / window.innerHeight - 0.5) * 2; };
    if (!still && parallax) window.addEventListener("pointermove", onMove, { passive: true });

    const t0 = clock();
    const awake = () => visible || !!wakeRef.current?.();
    const loop = (now) => {
      if (!alive || !awake()) { raf = 0; return; }
      cur.x += (target.x - cur.x) * 0.05; cur.y += (target.y - cur.y) * 0.05;
      const r = wrap.getBoundingClientRect();
      const sy = scrollParallax ? (r.top + r.height / 2 - window.innerHeight / 2 - api.prev.y) * -scrollParallax : 0;
      const o = { x: cur.x * parallax, y: cur.y * parallax * 0.6 + sy, sy, s: 1, rect: r };
      driverRef.current?.(o, api);
      const rot = 0.9 + ((now - t0) / 1000) * (Math.PI * 2 / period);
      if (!o.skip) draw(rot);
      if (o.x !== api.prev.x) wrap.style.setProperty("--plx", `${o.x.toFixed(2)}px`);
      if (o.y !== api.prev.y) wrap.style.setProperty("--ply", `${o.y.toFixed(2)}px`);
      if (o.s !== api.prev.s) wrap.style.setProperty("--pls", o.s.toFixed(4));
      api.prev = { x: o.x, y: o.y, s: o.s };
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && awake() && !still && !document.hidden) raf = requestAnimationFrame(loop); };
    const onScroll = () => { if (!raf && wakeRef.current) start(); };
    if (!still && wake) window.addEventListener("scroll", onScroll, { passive: true });
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (still) { if (visible && !drawn) draw(0.9); } else start(); }, { rootMargin: "100px" });
    io.observe(wrap);
    const onVis = () => start();
    document.addEventListener("visibilitychange", onVis);
    if (still) draw(0.9);

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", onMove); window.removeEventListener("scroll", onScroll); document.removeEventListener("visibilitychange", onVis);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ring, tilt, view, scale, period, palette, detail, parallax, scrollParallax]);

  return (
    <div ref={wrapRef} className={`planet-gl${className ? " " + className : ""}`} style={style} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <canvas ref={canvasRef}/>
      {fallback && <img ref={fbRef} className="planet-gl-fb" src={fallback} alt="" loading="lazy"/>}
    </div>
  );
}
