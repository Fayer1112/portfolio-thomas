import { PluginBeforeAfter, PluginCover, PluginDemo } from "./PluginFigma";

/*
  Figures propres à une étude de cas, par identifiant de projet.
  card : couverture de la carte · hero : à la place de la couverture de la page
  problem : à la fin du bloc « Le problème »
*/
export const CASE_FIGURES = {
  "plugin-figma": { card: PluginCover, hero: PluginDemo, problem: PluginBeforeAfter },
};
