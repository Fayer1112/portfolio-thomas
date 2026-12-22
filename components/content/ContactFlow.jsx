"use client";
import React, { useEffect, useRef, useState } from "react";
import { mission } from "../mission/store";
import { MAIL } from "./ContactTerminal";
import { STEPS, stepsFor, recapOf, projectFor, toMail } from "./contactQuestions";

/*
  Contact en questions courtes : une seule décision par écran.
  - Choisir une réponse fait avancer. Le stepper permet de revenir, rien n'est perdu.
  - Le focus suit la question, pour le clavier et les lecteurs d'écran.
  - Si l'envoi échoue, les réponses restent et partent aussi par la messagerie du visiteur.
*/

const EMPTY = { subject: "", need: "", delay: "", detail: "", name: "", email: "" };
const MAX_DETAIL = 1200;      // le message complet reste sous les 1 500 caractères de l'API
const PICK_MS = 260;          // le temps de voir sa réponse cochée
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(step, a) {
  const e = {};
  if (step === "detailOnly" && a.detail.trim().length < 10) e.detail = "Quelques mots de plus et je saurai quoi vous répondre.";
  if (step === "who") {
    if (a.name.trim().length < 2) e.name = "Il me manque votre nom.";
    if (!a.email.trim()) e.email = "Il me faut votre adresse pour vous répondre.";
    else if (!EMAIL.test(a.email.trim())) e.email = "Cette adresse semble incomplète. Exemple : nom@entreprise.fr";
  }
  return e;
}

function Stepper({ steps, index, onGo }) {
  return (
    <nav className="cf-nav" aria-label="Étapes du message">
      <p className="cf-count">
        <span>Question {index + 1} sur {steps.length}</span>
        <span className="cf-left">{STEPS[steps[index]].left}</span>
      </p>
      <ol className="cf-steps">
        {steps.map((s, i) => {
          const state = i < index ? "done" : i === index ? "now" : "next";
          return (
            <li key={s} className={`cf-step is-${state}`} aria-current={state === "now" ? "step" : undefined}>
              {state === "done"
                ? <button type="button" onClick={() => onGo(i)}><span className="sr-only">Revenir à : </span>{STEPS[s].name}</button>
                : <span>{STEPS[s].name}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Field({ id, label, error, inputRef, ...rest }) {
  return (
    <div className="cf-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} ref={inputRef} className="cf-input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest}/>
      {error && <p className="cf-err" id={`${id}-err`}>{error}</p>}
    </div>
  );
}

export default function ContactFlow({ onTrack, projects = [], onProject }) {
  const [a, setA] = useState(EMPTY);
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error | limited
  const [hp, setHp] = useState("");             // champ piège, vérifié côté serveur avec le temps passé
  const startedAt = useRef(Date.now());
  const titleRef = useRef(null);
  const formRef = useRef(null);
  const timer = useRef(0);
  const moved = useRef(false);                  // ne prend pas le focus au chargement de la page

  const steps = stepsFor(a);
  const step = steps[index];
  const q = STEPS[step];
  const sent = status === "sent";

  useEffect(() => () => clearTimeout(timer.current), []);
  // signale que les questions sont à l'écran : sur téléphone, le badge Mission s'efface pour ne rien couvrir
  useEffect(() => {
    const el = formRef.current; if (!el) return;
    const mark = (on) => document.body.classList.toggle("cf-in", on);
    const io = new IntersectionObserver(([e]) => mark(e.isIntersecting));
    io.observe(el);
    return () => { io.disconnect(); mark(false); };
  }, [sent]);
  useEffect(() => {
    if (!moved.current) return;
    const t = titleRef.current;
    t?.focus({ preventScroll: true });
    // petit écran : la question suivante peut commencer au-dessus de la zone visible
    const card = t?.closest(".cf");
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start" });
  }, [index, sent]);

  const go = (i) => { clearTimeout(timer.current); moved.current = true; setErrors({}); setStatus("idle"); setIndex(i); };
  const set = (k, v) => { setA((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };

  const pick = (id) => {
    if (onTrack) onTrack("contact_form_start");   // compté une fois par visite
    set(step, id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(index + 1), PICK_MS);
  };

  const send = async () => {
    setStatus("sending");
    const mail = toMail(a);
    try {
      const r = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...mail, name: a.name.trim(), email: a.email.trim(), website: hp, elapsed: Date.now() - startedAt.current }),
      });
      if (r.status === 422) {    // adresse refusée par le contrôle du serveur, plus strict
        setStatus("idle");
        setErrors({ email: "Cette adresse ne semble pas valide. Vérifiez-la, puis renvoyez." });
        formRef.current?.querySelector("#cf-email")?.focus();
        return;
      }
      if (!r.ok) { setStatus(r.status === 429 ? "limited" : "error"); return; }
      if (onTrack) onTrack("contact_form_send", { subject: mail.subject });
      moved.current = true;
      setStatus("sent");
      mission.complete("contact");
    } catch { setStatus("error"); }
  };

  const submit = (ev) => {
    ev.preventDefault();
    if (status === "sending" || q.options) return;
    const e = check(step, a);
    if (Object.keys(e).length) {
      setErrors(e);
      formRef.current?.querySelector(`#cf-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    if (step === "who") send(); else go(index + 1);
  };

  if (sent) {
    const project = projects.find((p) => p.id === projectFor(a));
    return (
      <div className="cf cf-sent">
        <h3 className="cf-title" ref={titleRef} tabIndex={-1}>Merci, c'est envoyé.</h3>
        <p className="cf-intro">Je vous répondrai à <strong>{a.email.trim()}</strong>.</p>
        {project && (
          <p className="cf-more">
            En attendant, le projet le plus proche de votre sujet :{" "}
            <a href={`/projets/${project.id}`} onClick={(e) => { if (onProject) { e.preventDefault(); onProject(project.id); } }}>{project.title}</a>
          </p>
        )}
        <button type="button" className="btn-ds btn-ds-ghost" onClick={() => { startedAt.current = Date.now(); setA({ ...EMPTY, name: a.name, email: a.email }); go(0); }}>
          Envoyer un autre message
        </button>
      </div>
    );
  }

  const failed = status === "error" || status === "limited";
  const mail = failed ? toMail(a) : null;
  const isDetail = step === "detail" || step === "detailOnly";

  return (
    <form className="cf" ref={formRef} onSubmit={submit} noValidate aria-label="Me contacter">
      <Stepper steps={steps} index={index} onGo={go}/>
      <div className="cf-hp" aria-hidden="true">
        <label htmlFor="cf-website">Laissez ce champ vide</label>
        <input id="cf-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)}/>
      </div>

      <div className="cf-q" key={step}>
        <p className="cf-intro" id="cf-intro">{q.intro(a)}</p>
        <h3 className="cf-title" id="cf-title" ref={titleRef} tabIndex={-1} aria-describedby="cf-intro">{q.title}</h3>

        {q.options && (
          <ul className="cf-opts" aria-labelledby="cf-title">
            {q.options.map((o) => (
              <li key={o.id}>
                <button type="button" className="cf-opt" aria-pressed={a[step] === o.id} onClick={() => pick(o.id)}>
                  {o.label}<i className={`bx ${a[step] === o.id ? "bx-check" : "bx-right-arrow-alt"}`} aria-hidden="true"/>
                </button>
              </li>
            ))}
          </ul>
        )}

        {isDetail && (
          <div className="cf-field">
            <textarea id="cf-detail" className="cf-input cf-area" rows={4} maxLength={MAX_DETAIL} value={a.detail}
              aria-labelledby="cf-title" aria-invalid={!!errors.detail} aria-describedby={errors.detail ? "cf-detail-err" : undefined}
              placeholder={step === "detail" ? "Exemple : une équipe de cinq, un outil interne à refondre." : undefined}
              onChange={(e) => set("detail", e.target.value)}/>
            {errors.detail && <p className="cf-err" id="cf-detail-err">{errors.detail}</p>}
          </div>
        )}

        {step === "who" && (
          <>
            <Field id="cf-name" label="Votre nom" autoComplete="name" value={a.name} error={errors.name} onChange={(e) => set("name", e.target.value)} maxLength={100}/>
            <Field id="cf-email" label="Votre e-mail" type="email" inputMode="email" autoComplete="email" value={a.email} error={errors.email} onChange={(e) => set("email", e.target.value)}/>
            {a.subject !== "autre" && <p className="cf-recap"><span className="sr-only">Votre demande : </span>{recapOf(a).join(" · ")}</p>}
          </>
        )}
      </div>

      <div role="alert">
        {failed && (
          <p className="cf-fail">
            {status === "limited" ? "Plusieurs messages viennent de partir, le formulaire fait une pause de quelques minutes. " : "Votre message n'est pas parti. Vos réponses sont toujours là. "}
            <a href={`mailto:${MAIL}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.message)}`}>L'envoyer depuis votre messagerie</a>
          </p>
        )}
      </div>

      {(index > 0) && (
        <div className="cf-acts">
          <button type="button" className="btn-ds btn-ds-ghost" onClick={() => go(index - 1)}>Retour</button>
          {!q.options && (
            <button type="submit" className="btn-ds btn-ds-primary" aria-disabled={status === "sending"}>
              {step === "who" ? (status === "sending" ? "Envoi en cours…" : failed ? "Réessayer" : "Envoyer à Thomas")
                : step === "detail" && !a.detail.trim() ? "Passer" : "Continuer"}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
