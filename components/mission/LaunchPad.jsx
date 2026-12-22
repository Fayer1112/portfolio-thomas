"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import PadVideo, { LIFT_VIDEO_MS } from "./PadVideo";
import MissionSteps from "./MissionSteps";
import { mission, useMission, coreDone, isReady } from "./store";

/*
  Pas de tir — la mission se termine ici.
  3 étapes validées + pas de tir à l'écran (ou clic « Lancer ») → 3… 2… 1… décollage.
  Contact envoyé avant → décollage boosté (flamme blanche, poussée x2, séparation d'étage).
  Séquence : T-3 la page s'assombrit, les feux de la tour s'allument · T-0 allumage, secousse,
  vapeur · 0→3 s ascension, étoiles étirées, lumière chaude qui balaie le site · fin : mission accomplie.
*/
const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const LIFT_MS = 3200;

function Warp({ on, boost }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!on) return;
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = cv.width = Math.round(innerWidth * dpr), H = cv.height = Math.round(innerHeight * dpr);
    const N = boost ? 200 : 120;
    const st = Array.from({ length: N }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7 }));
    const t0 = performance.now(); let raf = 0;
    const tick = (now) => {
      const t = (now - t0) / LIFT_MS;
      const ramp = Math.min(1, t * 1.6) * (t > 0.75 ? Math.max(0, 1 - (t - 0.75) * 4) : 1);
      const speed = (boost ? 46 : 30) * ramp * dpr;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      for (const s of st) {
        s.y += speed * s.z;
        if (s.y > H + 40) { s.y = -40; s.x = Math.random() * W; }
        const len = 2 + speed * s.z * 3.2;
        const a = (boost ? 0.55 : 0.42) * s.z;
        const gr = ctx.createLinearGradient(s.x, s.y, s.x, s.y - len);
        gr.addColorStop(0, boost ? `rgba(221,214,254,${a})` : `rgba(240,237,255,${a})`);
        gr.addColorStop(1, "rgba(240,237,255,0)");
        ctx.strokeStyle = gr;
        ctx.lineWidth = (0.4 + s.z * 0.9) * dpr;
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - len); ctx.stroke();
      }
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, boost]);
  return <canvas ref={ref} className={`lp-warp${on ? " on" : ""}`} aria-hidden="true"/>;
}

export default function LaunchPad({ cvHref }) {
  const m = useMission();
  const ready = isReady(m);
  const [seq, setSeq] = useState("idle"); // idle | count | lift | done
  const [count, setCount] = useState(3);
  const [live, setLive] = useState("");
  const [boostRun, setBoostRun] = useState(false);
  const timers = useRef([]);
  const stageRef = useRef(null);
  const auto = useRef(false);
  const docked = useRef(false);
  const pending = useRef(false);

  // Mission déjà accomplie lors d'une visite précédente → pas de tir vide
  useEffect(() => { if (mission.get().launched) setSeq("done"); }, []);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const at = (ms, fn) => timers.current.push(setTimeout(fn, ms));
  const endBody = () => document.body.classList.remove("tl-countdown", "tl-liftoff", "tl-boost");

  const finish = useCallback((boost) => {
    clear(); endBody();
    setSeq("done"); setLive("Mission accomplie.");
    mission.launched(boost);
  }, []);

  const start = useCallback(() => {
    if (!isReady(mission.get())) return;
    // La tour doit avoir fini de s'arrimer : le décollage repart de cette image-là
    if (!docked.current) { pending.current = true; return; }
    pending.current = false;
    clear();
    const boost = !!mission.get().contact;
    setBoostRun(boost);
    setSeq("count"); setCount(3);
    setLive("Décollage dans 3");
    document.body.classList.add("tl-countdown");
    if (boost) document.body.classList.add("tl-boost");
    at(1000, () => { setCount(2); setLive("2"); });
    at(2000, () => { setCount(1); setLive("1"); });
    at(3000, () => { setSeq("lift"); setLive(boost ? "Décollage, poussée maximale !" : "Décollage !"); document.body.classList.add("tl-liftoff"); });
    // La vidéo démarre avec le compte à rebours (allumage à T-0) et finit sur le pas de tir vide
    at(reduced() ? 3000 + 1400 : LIFT_VIDEO_MS, () => finish(boost));
  }, [finish]);

  const onDocked = useCallback(() => {
    docked.current = true;
    if (pending.current) start();
  }, [start]);

  // Démarrage automatique quand le pas de tir est bien à l'écran et la mission prête
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const s = mission.get();
      if (e.intersectionRatio >= 0.55 && isReady(s) && !s.launched && !auto.current) {
        auto.current = true;
        setTimeout(() => { if (!mission.get().launched) start(); }, 500);
      }
    }, { threshold: [0, 0.55, 0.8] });
    io.observe(el);
    return () => io.disconnect();
  }, [start, ready]);

  // Prêt pendant que le pas de tir est déjà visible
  useEffect(() => {
    if (!ready || m.launched || auto.current || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    if (r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4) { auto.current = true; start(); }
  }, [ready, m.launched, start]);

  useEffect(() => () => { clear(); endBody(); }, []);

  const replay = () => { auto.current = true; start(); };
  const running = seq === "count" || seq === "lift";
  const done = coreDone(m);
  const lights = [m.explore, m.project, m.cv];

  let status;
  if (seq === "done") status = (
    <div className="lp-status is-done">
      <p className="lp-status-title">Mission accomplie{m.boosted ? " · poussée maximale" : ""}</p>
      <p className="lp-status-txt">
        Merci d'avoir fait le tour. Ce parcours, c'est ma façon de concevoir : des étapes claires, un retour à chaque action,
        et un objectif qu'on a envie d'atteindre sans y être forcé.
        {!m.contact && <> Un projet en tête ? <a href="#contact" className="lp-link">Écrivez-moi</a>, la fusée se mettra en orbite.</>}
      </p>
      <button type="button" className="btn-ds btn-ds-ghost" onClick={replay}>Revoir le décollage</button>
    </div>
  );
  else if (running) status = (
    <div className="lp-status">
      <button type="button" className="btn-ds btn-ds-ghost" onClick={() => finish(boostRun)}>Passer l'animation</button>
    </div>
  );
  else if (ready) status = (
    <div className="lp-status is-ready">
      <p className="lp-status-title">Prêt au décollage</p>
      <button type="button" className="btn-ds btn-ds-energy" onClick={replay}>Lancer le compte à rebours</button>
    </div>
  );
  else status = (
    <div className="lp-status">
      <p className="lp-status-title">{done} étape{done > 1 ? "s" : ""} sur 3</p>
      <p className="lp-status-txt">Chaque étape allume un feu de la tour. À trois, la fusée décolle.</p>
    </div>
  );

  return (
    <section className={`sec lp lp-${seq}${boostRun || (seq === "done" && m.boosted) ? " lp-boosted" : ""}`} id="launchpad" aria-labelledby="lp-title">
      <h2 className="stit rv" id="lp-title">Pas de tir</h2>
      <div className="lp-grid">
        <div className="lp-stage" ref={stageRef}>
          <PadVideo seq={seq} onDocked={onDocked}>
            {/* feux de la tour, posés sur les lampes du rendu : un par étape validée, le dernier pour le boost */}
            <svg className="lp-svg" viewBox="0 0 720 1040" aria-hidden="true">
              {lights.map((on, i) => (
                <circle key={i} className={`lp-light${on ? " on" : ""}`} cx="266" cy={641 - i * 137.5} r="8"/>
              ))}
              <circle className={`lp-light lp-light-boost${m.contact ? " on" : ""}`} cx="266" cy="229" r="8"/>
            </svg>
          </PadVideo>
          {running && seq === "count" && (
            <div className="lp-num" aria-hidden="true"><span key={count}>{count}</span></div>
          )}
          {seq === "lift" && <div className="lp-num lp-go" aria-hidden="true"><span>Décollage</span></div>}
          {/* cercle du décompte, masqué par la silhouette de la tour et de la fusée : il passe derrière */}
          <div className="lp-ring-wrap" aria-hidden="true">
            <svg className="lp-ring" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="47" pathLength="1" style={{ strokeDashoffset: seq === "count" ? (count - 1) / 3 : running || seq === "done" ? 0 : 1 }}/>
            </svg>
          </div>
        </div>
        <div className="lp-side">
          <p className="lp-lead">
            La sonde est complète, il reste à la lancer. Trois étapes suffisent. Le message est un boost : il rend le décollage plus puissant, mais personne n'est obligé d'écrire pour voir la fin.
          </p>
          <MissionSteps m={m} cvHref={cvHref}/>
          {status}
        </div>
      </div>
      <Warp on={seq === "lift" && !reduced()} boost={boostRun}/>
      <div className="lp-sweep" aria-hidden="true"/>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{live}</div>
    </section>
  );
}
