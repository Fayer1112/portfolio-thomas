"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import RocketScene from "./RocketScene";
import MissionSteps from "./MissionSteps";
import { mission, useMission, coreDone, isReady } from "./store";

/*
  Pas de tir — la mission se termine ici.
  3 étapes validées + clic sur « Lancer » → 3… 2… 1… décollage.
  Contact envoyé avant → décollage boosté (secousse plus longue, étoiles plus rapides, lumière plus vive).
  Séquence : intro caméra à l'arrivée sur la section · T-3 la page s'assombrit, la fusée attend sur son pas de tir ·
  T-0 allumage, secousse, vapeur · T+1,5 s la fusée s'élève, étoiles étirées, lumière chaude qui balaie le site ·
  la fusée sort du cadre par le haut (plan fixe) · fin : mission accomplie.
  Les images viennent de Blender (RocketScene) ; la durée du décollage suit la séquence (24 images/s).
*/
const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const LIFT_MS = 3200;      // durée de l'effet de page (étoiles, lumière)
const IGNITE_MS = 3000;    // fin du compte à rebours : allumage
const LIFTOFF_MS = 4500;   // la fusée quitte le sol (image 108 du rendu)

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
  const [lifting, setLifting] = useState(false);
  const timers = useRef([]);
  const stageRef = useRef(null);
  const auto = useRef(false);

  // Mission déjà accomplie lors d'une visite précédente → pas de tir vide
  useEffect(() => { if (mission.get().launched) setSeq("done"); }, []);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const at = (ms, fn) => timers.current.push(setTimeout(fn, ms));
  const endBody = () => { document.body.classList.remove("tl-countdown", "tl-liftoff", "tl-boost"); setLifting(false); };

  const finish = useCallback((boost) => {
    clear(); endBody();
    setSeq("done"); setLive("Mission accomplie.");
    mission.launched(boost);
  }, []);

  const start = useCallback(() => {
    if (!isReady(mission.get())) return;
    clear();
    const boost = !!mission.get().contact;
    setBoostRun(boost);
    setSeq("count"); setCount(3);
    setLive("Décollage dans 3");
    document.body.classList.add("tl-countdown");
    if (boost) document.body.classList.add("tl-boost");
    at(1000, () => { setCount(2); setLive("2"); });
    at(2000, () => { setCount(1); setLive("1"); });
    at(IGNITE_MS, () => { setSeq("lift"); setLive(boost ? "Allumage, poussée maximale !" : "Allumage !"); if (reduced()) document.body.classList.add("tl-liftoff"); });
    if (reduced()) {
      at(IGNITE_MS + 1400, () => finish(boost));
    } else {
      at(LIFTOFF_MS, () => { setLive("Décollage !"); setLifting(true); document.body.classList.add("tl-liftoff"); });
      at(LIFTOFF_MS + LIFT_MS, () => finish(boost));
    }
  }, [finish]);

  // Le décollage ne se lance jamais seul : il demande un clic sur « Lancer ».

  useEffect(() => () => { clear(); endBody(); }, []);

  const replay = () => { auto.current = true; start(); };
  const running = seq === "count" || seq === "lift";
  const done = coreDone(m);
  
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
      <p className="lp-status-txt">Chaque étape validée rapproche du décollage. À trois, la fusée est prête.</p>
    </div>
  );

  return (
    <section className={`sec lp lp-${seq}${boostRun || (seq === "done" && m.boosted) ? " lp-boosted" : ""}`} id="launchpad" aria-labelledby="lp-title">
      <div className="seye rv">Mission</div>
      <h2 className="stit rv" id="lp-title">Pas de tir</h2>
      <div className="lp-grid">
        <div className="lp-stage" ref={stageRef}>
          <RocketScene phase={seq} reduced={reduced()} launched={!!m.launched}/>
          {running && seq === "count" && (
            <div className="lp-num" aria-hidden="true"><span key={count}>{count}</span></div>
          )}
          {seq === "lift" && !lifting && <div className="lp-num lp-go" aria-hidden="true"><span>Allumage</span></div>}
        </div>
        <div className="lp-side">
          <p className="lp-lead">
            Trois étapes suffisent pour lancer la fusée. Le message est un boost : il rend le décollage plus puissant, mais personne n'est obligé d'écrire pour voir la fin.
          </p>
          <MissionSteps m={m} cvHref={cvHref}/>
          {status}
        </div>
      </div>
      <Warp on={lifting && !reduced()} boost={boostRun}/>
      <div className="lp-sweep" aria-hidden="true"/>
      <div className="sr-only" aria-live="polite" aria-atomic="true">{live}</div>
    </section>
  );
}
