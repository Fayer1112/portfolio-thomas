import { useState, useEffect } from "react";
import {
  DEFAULT_EXPERIENCES, EXPERIENCES_KEY, SHOWN_COUNT,
  parseStoredExperiences, normalizeExperiences,
  experienceMonths, experienceYears, formatMonths, latestExperiences, yearsLabel,
} from "../content/experiences";

const EMPTY = { id:"", org:"", role:"", status:"", start:"", end:"", takeaway:"", project:"", countInTotal:true, visible:true };

const byStartDesc = (a, b) => (b.start || "").localeCompare(a.start || "");

function ExperienceModal({ experience, projects, onSave, onClose }) {
  const isEdit = !!experience;
  const [f, setF] = useState(isEdit ? { ...EMPTY, ...experience } : EMPTY);
  const [ongoing, setOngoing] = useState(isEdit ? !experience.end : false);
  const [err, setErr] = useState({});
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const submit = () => {
    const e = {};
    if (!f.org.trim()) e.org = "Requis";
    if (!f.start) e.start = "Requis";
    if (!ongoing && !f.end) e.end = "Requis, ou cochez « Poste en cours »";
    if (!ongoing && f.start && f.end && f.end < f.start) e.end = "La fin doit suivre le début";
    if (Object.keys(e).length) { setErr(e); return; }
    const id = f.id || `${f.org}-${f.start}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    onSave({ ...f, id, org: f.org.trim(), end: ongoing ? "" : f.end });
  };
  return (
    <div className="movl" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mod" style={{ maxWidth:620 }}>
        <div className="modt">{isEdit ? `Modifier : ${experience.org}` : "Nouvelle expérience"}</div>
        <div className="mods">Les {SHOWN_COUNT} expériences visibles les plus récentes s'affichent en détail dans le parcours ; les autres sont regroupées sur une ligne « Avant ».</div>
        <div style={{ display:"flex", flexDirection:"column", gap:13 }}>
          <div className="frow">
            <div className="fgrp"><label className="flbl" htmlFor="xp-org">Entreprise *</label><input id="xp-org" className="finp" value={f.org} onChange={(e) => set("org", e.target.value)} placeholder="Air France"/>{err.org && <span className="ferr">{err.org}</span>}</div>
            <div className="fgrp"><label className="flbl" htmlFor="xp-status">Statut</label><input id="xp-status" className="finp" value={f.status} onChange={(e) => set("status", e.target.value)} placeholder="Alternance, CDD, CDI, Freelance…"/></div>
          </div>
          <div className="fgrp"><label className="flbl" htmlFor="xp-role">Poste</label><input id="xp-role" className="finp" value={f.role} onChange={(e) => set("role", e.target.value)} placeholder="Product Designer"/></div>
          <div className="frow">
            <div className="fgrp"><label className="flbl" htmlFor="xp-start">Début *</label><input id="xp-start" className="finp" type="month" value={f.start} onChange={(e) => set("start", e.target.value)}/>{err.start && <span className="ferr">{err.start}</span>}</div>
            <div className="fgrp">
              <label className="flbl" htmlFor="xp-end">Fin</label>
              <input id="xp-end" className="finp" type="month" value={ongoing ? "" : f.end} disabled={ongoing} onChange={(e) => set("end", e.target.value)}/>
              {err.end && <span className="ferr">{err.end}</span>}
              <label style={{ display:"flex", gap:6, alignItems:"center", fontSize:12, color:"var(--tx2)", marginTop:6 }}>
                <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)}/> Poste en cours
              </label>
            </div>
          </div>
          <div className="fgrp">
            <label className="flbl" htmlFor="xp-take">Ce que ça m'a apporté (une phrase)</label>
            <textarea id="xp-take" className="finp ftxa" style={{ minHeight:70 }} value={f.takeaway} onChange={(e) => set("takeaway", e.target.value)}/>
          </div>
          <div className="fgrp">
            <label className="flbl" htmlFor="xp-proj">Projet lié (bouton « Voir le projet »)</label>
            <select id="xp-proj" className="finp" value={f.project} onChange={(e) => set("project", e.target.value)}>
              <option value="">Aucun</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
          <div style={{ display:"flex", gap:20, flexWrap:"wrap" }}>
            <label style={{ display:"flex", gap:6, alignItems:"center", fontSize:12.5, color:"var(--tx2)" }}>
              <input type="checkbox" checked={f.countInTotal} onChange={(e) => set("countInTotal", e.target.checked)}/> Compter dans les années d'expérience
            </label>
            <label style={{ display:"flex", gap:6, alignItems:"center", fontSize:12.5, color:"var(--tx2)" }}>
              <input type="checkbox" checked={f.visible} onChange={(e) => set("visible", e.target.checked)}/> Afficher dans le parcours
            </label>
          </div>
        </div>
        <div className="modft"><button className="btn-sec" onClick={onClose}>Annuler</button><button className="btn-pri" onClick={submit}>{isEdit ? "Enregistrer" : "Ajouter"}</button></div>
      </div>
    </div>
  );
}

export default function ExperiencesAdmin({ token, projects = [], notify }) {
  const [list, setList] = useState(null);
  const [fromDb, setFromDb] = useState(false);
  const [edit, setEdit] = useState(null);
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then((s) => {
      const stored = parseStoredExperiences(s?.[EXPERIENCES_KEY]);
      setFromDb(!!stored);
      setList(stored || DEFAULT_EXPERIENCES);
    }).catch(() => setList(DEFAULT_EXPERIENCES));
  }, []);

  const persist = async (next, msg) => {
    const clean = normalizeExperiences(next);
    try {
      const r = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ key: EXPERIENCES_KEY, value: JSON.stringify(clean) }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setList(clean);
      setFromDb(true);
      notify?.(msg, "success");
      return true;
    } catch (e) {
      console.error(e);
      notify?.("Erreur lors de l'enregistrement du parcours", "error");
      return false;
    }
  };

  if (!list) return <div className="aempty">Chargement…</div>;

  const months = experienceMonths(list);
  const years = experienceYears(list);
  const shownIds = new Set(latestExperiences(list).map((x) => x.id));
  const sorted = [...list].sort(byStartDesc);
  const counted = sorted.filter((x) => x.countInTotal).map((x) => x.org);

  const save = async (x) => {
    const exists = list.some((y) => y.id === (edit?.id ?? x.id));
    const next = exists ? list.map((y) => (y.id === (edit?.id ?? x.id) ? x : y)) : [...list, x];
    if (await persist(next, exists ? "Expérience mise à jour" : "Expérience ajoutée")) { setEdit(null); setAdding(false); }
  };

  return (
    <>
      <div className="ahd">
        <div>
          <div className="atit">Parcours</div>
          <div className="asub">{list.length} expérience{list.length > 1 ? "s" : ""} · les {SHOWN_COUNT} plus récentes visibles s'affichent en détail sur le site</div>
        </div>
        <button className="btn-pri" onClick={() => setAdding(true)}>+ Nouvelle expérience</button>
      </div>

      <div style={{ background:"var(--bg3)", border:"1px solid var(--bdr)", borderRadius:12, padding:"18px 22px", marginBottom:20, maxWidth:720 }}>
        <div style={{ fontSize:13, color:"var(--tx2)", marginBottom:6 }}>Affiché sur le site</div>
        <div style={{ fontFamily:"var(--fd)", fontSize:28, fontWeight:800 }}>{years} ans d'expérience</div>
        <div style={{ fontSize:12.5, color:"var(--tx2)", marginTop:6, lineHeight:1.6 }}>
          Total exact : {formatMonths(months)}, arrondi à l'année supérieure. Les périodes qui se chevauchent ne comptent qu'une fois, un poste en cours compte jusqu'au mois actuel, et le mois de fin n'est pas compté.
          <br/>Comptées : {counted.length ? counted.join(", ") : "aucune"}.
        </div>
        {!fromDb && <div style={{ fontSize:12, color:"var(--tx3)", marginTop:8 }}>Valeurs par défaut : rien n'est encore enregistré en base. La première modification les enregistrera.</div>}
      </div>

      <table className="atbl">
        <thead><tr><th>Expérience</th><th>Période</th><th>Compte</th><th>Sur le site</th><th>Actions</th></tr></thead>
        <tbody>{sorted.map((x) => (
          <tr key={x.id}>
            <td><div style={{ fontFamily:"var(--fd)", fontWeight:700 }}>{x.org}</div><div style={{ fontSize:12, color:"var(--tx3)", marginTop:2 }}>{x.role}{x.status ? ` · ${x.status}` : ""}</div></td>
            <td><span style={{ fontSize:12, color:"var(--tx2)" }}>{x.start} → {x.end || "en cours"}</span><div style={{ fontSize:12, color:"var(--tx3)" }}>{yearsLabel(x)}</div></td>
            <td><span style={{ fontSize:12, color: x.countInTotal ? "var(--tx1)" : "var(--tx3)" }}>{x.countInTotal ? "Oui" : "Non"}</span></td>
            <td><span style={{ fontSize:12, color: shownIds.has(x.id) ? "var(--tx1)" : "var(--tx3)" }}>{shownIds.has(x.id) ? "Affichée" : x.visible ? "Hors des 5 dernières" : "Masquée"}</span></td>
            <td><div className="aacts"><button className="absm abed" onClick={() => setEdit(x)}>Modifier</button><button className="absm abdl" onClick={() => setConfirmId(x.id)}>Supprimer</button></div></td>
          </tr>
        ))}</tbody>
      </table>
      {list.length === 0 && <div className="aempty">Aucune expérience.</div>}

      {(edit || adding) && <ExperienceModal experience={edit} projects={projects} onSave={save} onClose={() => { setEdit(null); setAdding(false); }}/>}
      {confirmId && (
        <div className="movl" onClick={() => setConfirmId(null)}>
          <div className="mod" style={{ maxWidth:400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modt">Supprimer cette expérience ?</div>
            <div className="mods">{list.find((x) => x.id === confirmId)?.org} disparaîtra du parcours et du calcul des années.</div>
            <div className="modft">
              <button className="btn-sec" onClick={() => setConfirmId(null)}>Annuler</button>
              <button className="btn-pri" style={{ background:"#ef4444" }} onClick={async () => { if (await persist(list.filter((x) => x.id !== confirmId), "Expérience supprimée")) setConfirmId(null); }}>Supprimer</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
