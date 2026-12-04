"use client";
import React, { useEffect, useRef, useState } from "react";
import FrameSequence from "../space/FrameSequence";

/*
  Scène de la fusée — deux séquences rendues dans Blender (public/3d/fusee-*), lues dans le temps :
  · intro    : à l'arrivée sur la section, la caméra monte le long de la coque puis recule jusqu'au plan d'ensemble
  · pose     : dernière image de l'intro, la fusée attend sur son pas de tir
  · décollage: plan fixe, lancé avec le compte à rebours (allumage à T-0, la fusée sort du cadre par le haut)
  La mécanique (compte à rebours, conditions de mission) reste dans LaunchPad : cette scène ne fait que lire les images.
*/
const INTRO = { dir: "/3d/fusee-intro", count: 61, ms: 5000 };
const LIFT = { dir: "/3d/fusee-decollage", count: 133, ms: 11000 };

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export default function RocketScene({ phase, reduced, launched }) {
  const introRef = useRef(null);
  const liftRef = useRef(null);
  const boxRef = useRef(null);
  const raf = useRef(0);
  const prog = useRef(0);
  const played = useRef(false);
  const [liftOn, setLiftOn] = useState(false);

  const stop = () => { cancelAnimationFrame(raf.current); raf.current = 0; };
  const play = (ref, ms, ease, done, from = 0) => {
    stop();
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      const v = from + (1 - from) * (ease ? ease(t) : t);
      prog.current = v;
      ref.current?.setProgress(v);
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else { raf.current = 0; done?.(); }
    };
    raf.current = requestAnimationFrame(tick);
  };

  // Pose d'attente par défaut : la fusée entière sur son pas de tir.
  useEffect(() => { introRef.current?.setProgress(1); }, []);

  // Intro : une seule fois, quand la section est bien dans l'écran (et jamais si la mission est déjà accomplie).
  useEffect(() => {
    const el = boxRef.current; if (!el) return;
    if (reduced || launched) { introRef.current?.setProgress(1); return; }
    introRef.current?.setProgress(0);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || played.current) return;
      played.current = true; io.disconnect();
      play(introRef, INTRO.ms, easeInOut);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); };
  }, [reduced, launched]);

  // Décollage : lancé avec le compte à rebours, plan fixe, 24 images/s.
  useEffect(() => {
    if (phase === "count") {
      stop(); played.current = true;
      setLiftOn(true);
      prog.current = 0;
      liftRef.current?.setProgress(0);
      if (!reduced) play(liftRef, LIFT.ms, null);
    } else if (phase === "done") {
      const running = raf.current !== 0 && liftOn;
      played.current = true;
      setLiftOn(true);
      // fin du décollage ou « Passer l'animation » : on termine la lecture en fondu rapide au lieu de sauter à la fin
      if (running && !reduced && prog.current < 0.98) play(liftRef, 1400, null, null, prog.current);
      else if (!running) { stop(); liftRef.current?.setProgress(1); }
    } else if (phase === "idle") {
      setLiftOn(false);
    }
  }, [phase, reduced]);

  useEffect(() => stop, []);

  const showIntro = !liftOn || (reduced && phase !== "done");
  return (
    <div className="lp-scene" ref={boxRef} aria-hidden="true">
      <FrameSequence ref={introRef} className={`lp-cv${showIntro ? " on" : ""}`} dir={INTRO.dir} count={INTRO.count} fit="contain" blend lazyMargin="150% 0px"/>
      <noscript><img className="lp-cv on" src="/3d/fusee-pose.webp" alt="" width="640" height="924"/></noscript>
      <FrameSequence ref={liftRef} className={`lp-cv${showIntro ? "" : " on"}`} dir={LIFT.dir} count={LIFT.count} fit="contain" blend lazyMargin="150% 0px"/>
    </div>
  );
}
