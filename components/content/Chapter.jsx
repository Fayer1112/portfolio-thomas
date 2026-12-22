"use client";
import React from "react";
import Probe from "../space/Probe";

/*
  En-tête de chapitre : le titre, une phrase du récit, et la pièce de la sonde qui se monte.
  Le récit : une sonde se construit au fil de la page, une pièce par section, jusqu'au pas de tir.
*/
export default function Chapter({ part, title, id, story, children }) {
  return (
    <header className="ch">
      <div className="ch-txt">
        <h2 className="stit rv" id={id}>{title}</h2>
        <p className="ch-story rv">{story}</p>
        {children}
      </div>
      <Probe part={part}/>
    </header>
  );
}
