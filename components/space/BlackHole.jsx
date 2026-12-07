"use client";
import React, { useEffect, useRef, useState } from "react";
import FrameSequence from "./FrameSequence";
import { rocketPose, rocketTransform } from "./blackHoleRocket";

/*
  Trou noir — transition de chapitre avant Projets (rendu Blender, 120 images).
  1. Approche : tant qu'il entre dans l'écran, il vient vers nous (échelle 0,6 → 1),
     halo violet diffus qui respire. Rien n'est piloté image par image par le scroll.
  2. Déclenché (en descendant seulement) : quand sa section est bien à l'écran, on la cadre,
     on retient la descente, on attend que toutes les images soient décodées, puis la séquence
     COMPLÈTE se joue seule (4,4 s). La fusée arrive par la gauche, plonge dans le trou noir,
     traverse le tunnel et ressort vers le bas de l'écran.
     Le visiteur n'est jamais enfermé : remonter ou cliquer dans le menu annule la lecture.
  3. Fin de lecture : le scroll est rendu, glissement doux vers la section suivante.
  4. Retour : si on remonte, sens inverse plus court (1,1 s), sans blocage ni glissement imposé.
     Un saut demandé par le menu traverse la section sans relancer l'animation.
  Mouvement réduit : image fixe, pas de lecture automatique, rien n'est bloqué.
*/
const COUNT = 120;
const FWD_MS = 4400, REV_MS = 1100;
const READY_TIMEOUT_MS = 3000; // au-delà, on lance quand même avec les images déjà prêtes
// Courbe douce (sinusoïdale) : départ et arrivée en douceur, sans à-coup au milieu
const easeInOut = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"]);

const UP_KEYS = new Set(["PageUp", "ArrowUp", "Home"]);

// Pendant la lecture, la descente est retenue (sans toucher à overflow : pas de saut de mise
// en page). Mais rien n'enferme le visiteur : remonter (molette, tactile, clavier) ou cliquer
// dans le menu annule l'animation tout de suite, via onEscape(raison).
function createScrollLock(onEscape) {
  let on = false, touchY = 0;
  const editable = (e) => e.target?.closest?.("input,textarea,select,[contenteditable]");
  const onWheel = (e) => {
    if (e.deltaY < 0) return onEscape("up");
    if (e.cancelable) e.preventDefault();
  };
  const onTouchStart = (e) => { touchY = e.touches[0]?.clientY ?? 0; };
  const onTouchMove = (e) => {
    const y = e.touches[0]?.clientY ?? touchY;
    if (y > touchY + 4) return onEscape("up"); // doigt vers le bas = on remonte la page
    if (e.cancelable) e.preventDefault();
  };
  const onKey = (e) => {
    if (!SCROLL_KEYS.has(e.key) || editable(e)) return;
    if (UP_KEYS.has(e.key) || (e.key === " " && e.shiftKey)) return onEscape("up");
    e.preventDefault();
  };
  const onNav = (e) => { if (e.target?.closest?.(".nav,.nmob")) onEscape("nav"); };
  return {
    lock() {
      if (on) return; on = true;
      document.documentElement.classList.add("bh-lock");
      window.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("keydown", onKey, true);
      document.addEventListener("click", onNav, true);
    },
    unlock() {
      if (!on) return; on = false;
      document.documentElement.classList.remove("bh-lock");
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("click", onNav, true);
    },
    get on() { return on; },
  };
}

export default function BlackHole() {
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const seqRef = useRef(null);
  const rocketRef = useRef(null);
  const [mobile, setMobile] = useState(false);
  useEffect(() => { setMobile(!!window.matchMedia?.("(max-width:768px)").matches); }, []);

  useEffect(() => {
    const wrap = wrapRef.current, stage = stageRef.current, rocket = rocketRef.current;
    if (!wrap || !stage) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let phase = "approach"; // approach | arm | fwd | done | rev
    // Une seule lecture par visite : mémorisée pour l'onglet (une nouvelle visite = un nouvel onglet)
    const PLAYED_KEY = "tl_bh_played";
    let played = false;
    try { played = sessionStorage.getItem(PLAYED_KEY) === "1"; } catch {}
    const markPlayed = () => { played = true; try { sessionStorage.setItem(PLAYED_KEY, "1"); } catch {} };
    let p = 0, raf = 0, from = 0, to = 0, t0 = 0, dur = 0;
    // Saut demandé par le menu : on laisse passer le défilement sans redéclencher l'animation
    let navJumpUntil = 0;
    const NAV_JUMP_MS = 1800;
    // Le visiteur reprend la main (remonte ou clique dans le menu) : on arrête tout, sans glissement
    const escape = (why) => {
      cancelAnimationFrame(raf); raf = 0;
      lock.unlock();
      stage.classList.remove("is-playing", "is-rev");
      if (why === "up") { phase = "approach"; stage.classList.remove("is-done"); setP(0); }
      else { phase = "done"; stage.classList.add("is-done"); setP(1); markPlayed(); }
    };
    const lock = createScrollLock(escape);
    const onNavClick = (e) => { if (e.target?.closest?.(".nav,.nmob")) navJumpUntil = performance.now() + NAV_JUMP_MS; };
    document.addEventListener("click", onNavClick, true);
    let size = { w: stage.clientWidth, h: stage.clientHeight };

    const placeRocket = (v) => {
      if (!rocket) return;
      const pose = rocketPose(v);
      rocket.style.opacity = pose.o.toFixed(3);
      if (pose.o > 0) rocket.style.transform = rocketTransform(pose, size.w, size.h, rocket.offsetHeight);
    };
    const setP = (v) => {
      p = v;
      seqRef.current?.setProgress(v);
      stage.classList.toggle("tun", v > 0.58);
      stage.style.setProperty("--bhp", v.toFixed(3));
      placeRocket(v);
    };
    // Fin de lecture : on glisse en douceur vers la section suivante (aller) ou précédente (retour).
    // Pas de glissement si la section a déjà quitté l'écran (l'utilisateur est parti ailleurs).
    const glide = (down) => {
      const r = wrap.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < vh * 0.15 || r.top > vh * 0.85) return;
      if (down) {
        const next = wrap.nextElementSibling;
        const nav = document.querySelector(".nav")?.offsetHeight || 0;
        if (next) window.scrollTo({ top: window.scrollY + next.getBoundingClientRect().top - nav, behavior: "smooth" });
      } else {
        // retour : on remonte jusqu'à ce que la section précédente remplisse l'écran
        window.scrollTo({ top: Math.max(0, window.scrollY + r.top - vh), behavior: "smooth" });
      }
    };
    const finish = (skipGlide) => {
      raf = 0;
      lock.unlock();
      if (phase === "fwd") { phase = "done"; stage.classList.remove("is-playing"); stage.classList.add("is-done"); markPlayed(); if (!skipGlide) glide(true); }
      // retour (on remonte) : jamais de glissement imposé, le visiteur garde la main
      else { phase = "approach"; stage.classList.remove("is-playing", "is-rev", "is-done"); setP(0); onScroll(); }
    };
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      setP(from + (to - from) * easeInOut(t));
      if (t < 1) raf = requestAnimationFrame(step); else finish();
    };
    const play = (dir) => {
      cancelAnimationFrame(raf);
      phase = dir; from = p; to = dir === "fwd" ? 1 : 0;
      dur = (dir === "fwd" ? FWD_MS : REV_MS) * Math.max(0.25, Math.abs(to - from));
      t0 = performance.now();
      stage.classList.remove("is-done");
      stage.classList.add("is-playing");
      stage.classList.toggle("is-rev", dir === "rev");
      raf = requestAnimationFrame(step);
    };
    // Aller : on cadre la section, on bloque, et on attend que les images soient décodées
    // (une lecture qui démarre sur des images manquantes, c'est ce qui donnait des saccades).
    const arm = () => {
      cancelAnimationFrame(raf);
      phase = "arm";
      lock.lock();
      stage.classList.remove("is-done", "is-rev");
      stage.classList.add("is-playing");
      const top = window.scrollY + wrap.getBoundingClientRect().top;
      if (Math.abs(wrap.getBoundingClientRect().top) > 2) window.scrollTo({ top, behavior: "smooth" });
      const start = performance.now();
      const wait = (now) => {
        const ready = (seqRef.current?.loaded() ?? 1) >= 1;
        if (ready || now - start > READY_TIMEOUT_MS) play("fwd");
        else raf = requestAnimationFrame(wait);
      };
      raf = requestAnimationFrame(wait);
    };

    let lastY = window.scrollY;
    function onScroll() {
      const r = wrap.getBoundingClientRect(), vh = window.innerHeight;
      const goingUp = window.scrollY < lastY, goingDown = window.scrollY > lastY; lastY = window.scrollY;
      // approche : 0 quand le haut de la section touche le bas de l'écran, 1 quand il touche le haut
      const a = Math.min(1, Math.max(0, 1 - r.top / vh));
      stage.style.setProperty("--bha", a.toFixed(3));
      if (reduce) return;
      if (played) {
        // Lecture déjà faite : une fois la section hors de l'écran, on la remet sur l'image fixe
        if ((r.bottom < 0 || r.top > vh) && p !== 0) { stage.classList.remove("is-done", "is-playing", "is-rev"); phase = "approach"; setP(0); }
        return;
      }
      const away = r.bottom < 0 || r.top > vh;
      // Lecture verrouillée : seul un saut lointain (barre de défilement, lien externe) l'interrompt
      if (lock.on && !away) return;
      // Traversée rapide : la section sort de l'écran pendant la lecture → état final direct
      if (away && (phase === "fwd" || phase === "rev" || phase === "arm")) {
        cancelAnimationFrame(raf);
        const past = r.bottom < 0;
        phase = past ? "fwd" : "rev"; setP(past ? 1 : 0); finish(true);
        return;
      }
      if (away) return;
      // section bien cadrée → lecture complète ; on remonte au-dessus → retour allégé
      // depuis le retour, on ne relance l'aller que si l'on redescend vraiment
      // L'aller ne se déclenche qu'en descendant, et jamais pendant un saut demandé par le menu
      const navJump = performance.now() < navJumpUntil;
      if (!navJump && goingDown && (phase === "approach" || phase === "rev") && r.top < vh * 0.2 && r.bottom > vh * 0.6) arm();
      else if ((phase === "done" || phase === "fwd") && (r.top > vh * 0.45 || (goingUp && r.top < 0 && r.bottom > vh * 0.5))) play("rev");
    }
    const onResize = () => { size = { w: stage.clientWidth, h: stage.clientHeight }; placeRocket(p); onScroll(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    // Déjà vue pendant cette visite : image fixe du trou noir, comme en mouvement réduit
    setP(0); onScroll();
    return () => {
      cancelAnimationFrame(raf);
      lock.unlock();
      document.removeEventListener("click", onNavClick, true);
      window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onResize);
    };
  }, [mobile]);

  return (
    <div ref={wrapRef} className="bh" aria-hidden="true">
      <div ref={stageRef} className="bh-stage">
        <div className="bh-halo"><span/><span/></div>
        <FrameSequence key={mobile ? "m" : "d"} ref={seqRef} blend className="bh-seq" dir={mobile ? "/3d/black-hole-mobile" : "/3d/black-hole"} count={COUNT}/>
        <div ref={rocketRef} className="bh-rocket"><img src="/3d/rocket.webp" alt="" width="264" height="600" draggable="false" decoding="async"/></div>
      </div>
    </div>
  );
}
