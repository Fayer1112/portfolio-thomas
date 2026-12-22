"use client";
import React, { useEffect, useRef } from "react";

/*
  Plan de roche en pleine largeur : une respiration entre deux sections.
  Trois images (rendues dans Blender) : la roche en lumière violette, la même en lumière chaude,
  et les blocs du premier plan. Au défilement, le premier plan passe plus vite que le fond
  et la lumière chaude se lève. Décor pur : masqué aux lecteurs d'écran, fixe en mouvement réduit.
*/
export default function RockBreak({ name }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      // -1 : le plan entre par le bas de l'écran ; 1 : il sort par le haut
      const k = 1 - (2 * r.bottom) / (window.innerHeight + r.height);
      el.style.setProperty("--k", Math.max(-1, Math.min(1, k)).toFixed(4));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const io = new IntersectionObserver(([e]) => {
      window.removeEventListener("scroll", onScroll);
      if (e.isIntersecting) { window.addEventListener("scroll", onScroll, { passive: true }); onScroll(); }
    });
    io.observe(el);
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  const img = (layer) => (
    <img className={`rock-${layer}`} alt="" loading="lazy" decoding="async" width="2200" height="935"
      src={`/roche/${name}-${layer}.webp`} srcSet={`/roche/${name}-${layer}-1100.webp 1100w, /roche/${name}-${layer}.webp 2200w`}
      sizes="(max-width:768px) 760px, 108vw"/>
  );
  return (
    <div className={`rock rock--${name}`} ref={ref} aria-hidden="true">
      <div className="rock-back">{img("violet")}{img("chaud")}</div>
      {img("devant")}
    </div>
  );
}
