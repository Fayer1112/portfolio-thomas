"use client";
import React, { useEffect, useRef, useState } from "react";

/*
  Trou noir : transition de chapitre après Projets.
  Deux vidéos calculées image par image, avec la même caméra :
  - veille.mp4 : le disque tourne en boucle (6 s, sans raccord visible) tant qu'il est à l'écran ;
  - passage.mp4 : la fusée arrive de près, s'éloigne, se fait capturer, orbite de plus en plus vite,
    s'étire et franchit l'horizon ; on traverse à sa suite et elle ressort vers le bas de l'écran.
  Les lumières sont réellement courbées et les vitesses suivent la chute libre : rien n'est linéaire.
  1. Approche : tant qu'il entre dans l'écran, il vient vers nous (échelle 0,58 → 1).
  2. Déclenché (en descendant seulement) : quand sa section est bien à l'écran, on la cadre,
     on retient la descente et le passage se joue (5 s).
     Le visiteur n'est jamais enfermé : remonter ou cliquer dans le menu annule la lecture.
  3. Fin de lecture : le scroll est rendu, glissement doux vers la section suivante.
  4. Retour : si on remonte, on retrouve le disque qui tourne, sans blocage.
  Mouvement réduit, ou lecture refusée par le navigateur : image fixe, rien n'est bloqué.
*/
const READY_TIMEOUT_MS = 3000; // au-delà, on n'impose pas l'attente : on laisse passer le visiteur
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

const PLAYED_KEY = "tl_bh_played";
const NAV_JUMP_MS = 1800;

export default function BlackHole() {
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const idleRef = useRef(null);
  const runRef = useRef(null);
  // null au premier rendu : le bon format n'est connu que dans le navigateur, on ne charge rien avant
  const [dir, setDir] = useState(null);
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    setReduce(!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    setDir(window.matchMedia?.("(max-aspect-ratio: 4/5)").matches ? "/3d/trou-noir/haut" : "/3d/trou-noir/large");
  }, []);

  // Chargement quand la section approche ; la veille ne tourne que si elle est visible
  useEffect(() => {
    const wrap = wrapRef.current, idle = idleRef.current, run = runRef.current;
    if (!dir || reduce || !wrap || !idle || !run) return;
    let visible = false;
    const spin = () => { if (visible) idle.play().catch(() => {}); else idle.pause(); };
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      idle.preload = run.preload = "auto"; idle.load(); run.load();
      spin(); // load() annule une lecture déjà demandée : arrivée directe sur la section
    }, { rootMargin: "200% 0px" });
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting; spin();
    });
    near.observe(wrap); seen.observe(wrap);
    return () => { near.disconnect(); seen.disconnect(); };
  }, [dir, reduce]);

  useEffect(() => {
    const wrap = wrapRef.current, stage = stageRef.current, run = runRef.current;
    if (!dir || !wrap || !stage) return;
    let phase = "approach"; // approach | arm | fwd | done
    // Une seule lecture par visite : mémorisée pour l'onglet (une nouvelle visite = un nouvel onglet)
    let played = false;
    try { played = sessionStorage.getItem(PLAYED_KEY) === "1"; } catch {}
    const markPlayed = () => { played = true; try { sessionStorage.setItem(PLAYED_KEY, "1"); } catch {} };
    let raf = 0;
    // Saut demandé par le menu : on laisse passer le défilement sans redéclencher l'animation
    let navJumpUntil = 0;
    const show = (p) => {
      phase = p;
      stage.classList.toggle("is-playing", p === "arm" || p === "fwd");
      stage.classList.toggle("is-run", p === "fwd" || p === "done");
      stage.classList.toggle("is-done", p === "done");
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; lock.unlock(); run?.pause(); };
    // Le visiteur reprend la main (remonte ou clique dans le menu) : on arrête tout, sans glissement
    const lock = createScrollLock((why) => {
      stop();
      if (why === "nav") markPlayed();
      show("approach");
    });
    const onNavClick = (e) => { if (e.target?.closest?.(".nav,.nmob")) navJumpUntil = performance.now() + NAV_JUMP_MS; };
    document.addEventListener("click", onNavClick, true);

    // Fin de lecture : on glisse vers la section suivante, sauf si le visiteur est déjà parti ailleurs
    const glide = () => {
      const r = wrap.getBoundingClientRect(), vh = window.innerHeight, next = wrap.nextElementSibling;
      if (!next || r.bottom < vh * 0.15 || r.top > vh * 0.85) return;
      const nav = document.querySelector(".nav")?.offsetHeight || 0;
      window.scrollTo({ top: window.scrollY + next.getBoundingClientRect().top - nav, behavior: "smooth" });
    };
    const finish = () => { if (phase !== "fwd") return; stop(); show("done"); markPlayed(); glide(); };
    // Lecture impossible (réseau trop lent, économie d'énergie) : on rend la main tout de suite
    const giveUp = () => { stop(); show("approach"); markPlayed(); };

    const play = () => {
      run.currentTime = 0;
      run.play().then(() => {
        if (phase !== "arm") { run.pause(); return; }
        show("fwd");
      }, () => { if (phase === "arm") giveUp(); });
    };
    const arm = () => {
      show("arm");
      lock.lock();
      const top = wrap.getBoundingClientRect().top;
      if (Math.abs(top) > 2) window.scrollTo({ top: window.scrollY + top, behavior: "smooth" });
      const start = performance.now();
      const wait = (now) => {
        if (run.readyState >= 4) { raf = 0; play(); }
        else if (now - start > READY_TIMEOUT_MS) giveUp();
        else raf = requestAnimationFrame(wait);
      };
      raf = requestAnimationFrame(wait);
    };

    let lastY = window.scrollY;
    const onScroll = () => {
      const r = wrap.getBoundingClientRect(), vh = window.innerHeight;
      const goingDown = window.scrollY > lastY; lastY = window.scrollY;
      // approche : 0 quand le haut de la section touche le bas de l'écran, 1 quand il touche le haut
      stage.style.setProperty("--bha", Math.min(1, Math.max(0, 1 - r.top / vh)).toFixed(3));
      if (reduce) return;
      const away = r.bottom < 0 || r.top > vh;
      if (away) {
        // section sortie de l'écran, même en pleine lecture : on la remet sur la veille
        if (phase !== "approach") { stop(); if (r.bottom < 0) markPlayed(); show("approach"); }
        return;
      }
      if (played || lock.on || phase !== "approach" || performance.now() < navJumpUntil) return;
      if (goingDown && r.top < vh * 0.2 && r.bottom > vh * 0.6) arm();
    };
    run?.addEventListener("ended", finish);
    const onError = () => { if (phase === "arm" || phase === "fwd") giveUp(); };
    run?.addEventListener("error", onError);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      stop();
      document.removeEventListener("click", onNavClick, true);
      run?.removeEventListener("ended", finish); run?.removeEventListener("error", onError);
      window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll);
    };
  }, [dir, reduce]);

  return (
    <div ref={wrapRef} className="bh" aria-hidden="true">
      <div ref={stageRef} className="bh-stage">
        {dir && <img className="bh-v" src={`${dir}/fixe.webp`} alt="" loading="lazy" decoding="async"/>}
        {dir && !reduce && <>
          <video ref={idleRef} className="bh-v" src={`${dir}/veille.mp4`} muted loop playsInline preload="none" tabIndex={-1}/>
          <video ref={runRef} className="bh-v bh-run" src={`${dir}/passage.mp4`} muted playsInline preload="none" tabIndex={-1}/>
        </>}
      </div>
    </div>
  );
}
