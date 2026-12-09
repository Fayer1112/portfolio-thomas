"use client";
import React, { useEffect, useRef } from "react";

/*
  PlanetGL — planète en temps réel (WebGL 1, aucune dépendance).
  Lancer de rayons dans le fragment shader : une sphère + (option) un anneau plan,
  éclairés par LA lumière du site (le soleil, en haut à droite). Ombre de l'anneau
  sur la planète et de la planète sur l'anneau.

  Surface : texture équirectangulaire cuite dans Blender si `texture` est fourni
  (2:1, raccord gauche/droite), sinon bandes procédurales dans la palette de marque.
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
uniform float uHasTex;
uniform sampler2D uTex;
uniform vec3 uLight;     // direction vers le soleil (normalisée)
uniform vec3 cDeep; uniform vec3 cMid; uniform vec3 cHi; uniform vec3 cRim; uniform vec3 cSun;
uniform float uScale;    // rayon de la planète en unités écran
uniform float uBody;     // 1 : planète visible ; 0 : anneau seul (la planète du hero vient s'y loger)
uniform float uHole;     // la sphère, même invisible, masque l'arrière de l'anneau (0..1)
uniform float uRingVis;  // opacité de l'anneau (0 : seule son ombre est portée)
uniform float uShadow;   // force de l'ombre de l'anneau sur la planète

float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}

mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}

vec3 surface(vec3 q){
  // q : point sur la sphère, repère de la planète (axe = y)
  float lon=atan(q.z,q.x)+uRot, lat=asin(clamp(q.y,-1.,1.));
  if(uHasTex>.5){
    vec2 uv=vec2(fract(lon/6.2831853),.5-lat/3.1415926);
    return texture2D(uTex,uv).rgb;
  }
  // bandes de géante gazeuse, turbulence douce qui se déplace avec la rotation
  vec2 w=vec2(cos(lon),sin(lon));
  float t=fbm(vec2(lat*9.,0.)+w*1.6+fbm(w*2.2+lat*3.)*1.3);
  float b=sin(lat*14.+t*4.)*.5+.5;
  vec3 c=mix(cDeep,cMid,smoothstep(.15,.85,b));
  c=mix(c,cHi,smoothstep(.72,1.,t)*.55);
  return c;
}

void main(){
  vec2 uv=v*vec2(uRes.x/uRes.y,1.)/uScale;
  // caméra orthographique légèrement plongeante
  mat3 cam=rx(uView);
  vec3 ro=cam*vec3(uv,-6.), rd=cam*vec3(0,0,1);
  mat3 tilt=rz(uTilt);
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
    vec3 q=transpose3(tilt)*N;
    vec3 base=surface(q);
    float diff=max(dot(N,L),0.);
    float term=smoothstep(-.08,.35,dot(N,L));
    // ombre de l'anneau sur la planète
    float sh=1.;
    if(uRing>.5){ float dn=dot(L,nrm); if(abs(dn)>1e-4){ float t=-dot(p,nrm)/dn; vec3 s=p+L*t; float r=length(s);
      if(t>0.) sh=1.-.55*uShadow*smoothstep(1.35-.02,1.35+.02,r)*(1.-smoothstep(2.35-.02,2.35+.02,r)); } }
    vec3 lit=base*(.06+1.15*diff*sh)*mix(vec3(1.),cSun,.35*term);
    float fres=pow(1.-max(dot(N,-rd),0.),3.);
    lit+=cRim*fres*(.35+.65*smoothstep(-.4,.4,dot(N,-L)*.5+.5))*.9;   // atmosphère, contre-jour violet
    lit+=cSun*fres*term*.25;
    planet=vec4(lit,1.)*cov;
  }
  vec4 ring=vec4(0.);
  if(tR<1e8){
    float r=length(pR);
    float k=(r-1.35)/1.;
    // fines bandes atténuées quand elles deviennent plus fines qu'un pixel (anneau vu par la tranche)
    float fw=px*3.;
    #ifdef GL_OES_standard_derivatives
    fw=fwidth(k);
    #endif
    float amp=clamp(1.-fw*48./3.1415926,0.,1.);
    float bands=.55+.45*amp*sin(k*48.+n(vec2(k*22.,0.))*5.);
    float e=max(fw,.004);
    float a=smoothstep(0.,max(.06,e*1.5),k)*smoothstep(1.,min(.86,1.-e*1.5),k)*(.35+.5*bands);
    a*=1.-.85*smoothstep(.42-e,.42+e,k)*(1.-smoothstep(.47-e,.47+e,k));   // division de Cassini
    vec3 rc=mix(cMid,cHi,bands);
    // ombre de la planète sur l'anneau
    float bb=dot(pR,L); float Ds=sqrt(max(dot(pR,pR)-bb*bb,0.));
    float sh=(-bb>0.)?mix(.25,1.,smoothstep(1.-.025,1.+.025,Ds)):1.;
    rc*= (.3+.9*sh)*mix(vec3(1.),cSun,.25);
    a*=uRingVis;
    ring=vec4(rc*a,a);
  }
  // composition dans l'ordre de profondeur (prémultiplié)
  vec4 body=planet*uBody;
  float occ=planet.a*max(uBody,uHole);
  if(tR<tS){ col=ring+body*(1.-ring.a); } else { col=body+ring*(1.-occ); }
  gl_FragColor=col;
}`.replace("transpose3(tilt)", "mat3(tilt[0][0],tilt[1][0],tilt[2][0],tilt[0][1],tilt[1][1],tilt[2][1],tilt[0][2],tilt[1][2],tilt[2][2])");

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// Palettes alignées sur les tokens brand/energy
const PALETTES = {
  violet: { deep: "#1A0B45", mid: "#5B2BC2", hi: "#C4B5FD", rim: "#8B5CF6", sun: "#FFD29A" },
  dusk:   { deep: "#140A33", mid: "#46239A", hi: "#A78BFA", rim: "#7C3AED", sun: "#FFC27A" },
};

// horloge commune : deux planètes de même période tournent en phase (raccord du vol hero → Présentation)
let T0 = 0;
const clock = () => (T0 || (T0 = performance.now()));

export const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function PlanetGL({
  className, style,
  ring = false, tilt = -0.24, view = 0.16, scale = 0.9,
  period = 110, palette = "violet", texture,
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
    // soleil : en haut à droite, légèrement devant
    const l = [0.78, 0.52, -0.12], ln = Math.hypot(...l);
    gl.uniform3f(U("uLight"), l[0] / ln, l[1] / ln, l[2] / ln);
    gl.uniform1f(U("uTilt"), tilt); gl.uniform1f(U("uView"), view); gl.uniform1f(U("uRing"), ring ? 1 : 0);
    gl.uniform1f(U("uScale"), scale); gl.uniform1f(U("uHasTex"), 0);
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
    const draw = (rot) => {
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, cv.width, cv.height);
      gl.uniform1f(uRot, rot);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!drawn) { drawn = true; wrap.classList.add("is-ready"); onReady?.(); }
    };

    if (texture) {
      const img = new Image(); img.crossOrigin = "anonymous"; img.decoding = "async";
      img.onload = () => {
        if (!alive) return;
        const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform1i(U("uTex"), 0); gl.uniform1f(U("uHasTex"), 1);
        if (still) draw(0.9);
      };
      img.src = texture;
    }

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
  }, [ring, tilt, view, scale, period, palette, texture, parallax, scrollParallax]);

  return (
    <div ref={wrapRef} className={`planet-gl${className ? " " + className : ""}`} style={style} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <canvas ref={canvasRef}/>
      {fallback && <img ref={fbRef} className="planet-gl-fb" src={fallback} alt="" loading="lazy"/>}
    </div>
  );
}
