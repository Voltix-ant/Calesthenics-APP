/** Type de mesure : en répétitions ou en secondes */
export type MeasureType = "reps" | "time";

/** Type de charge : aucune, poids ajouté (lesté) ou élastique d'assistance */
export type LoadType = "none" | "weight" | "band";

/** Un exercice de la bibliothèque, tel que stocké dans la table `exercises` */
export type Exercise = {
  id: number;
  name: string;
  type: MeasureType;
  load_type: LoadType;
};

export const MEASURE_LABELS: Record<MeasureType, string> = {
  reps: "Répétitions",
  time: "Temps",
};

export const LOAD_LABELS: Record<LoadType, string> = {
  none: "Poids du corps",
  weight: "Lesté",
  band: "Élastique",
};

/** Comparaison de noms sans tenir compte des majuscules ni des espaces autour */
export const normalizeExerciseName = (name: string) =>
  name.trim().toLocaleLowerCase("fr-FR");

/**
 * Forme de recherche : sans majuscules ni accents (« Élévation » →
 * « elevation »). `normalize("NFD")` sépare chaque lettre accentuée en lettre
 * + accent (« é » → « e » + « ´ ») ; on retire ensuite les accents seuls
 * (plage Unicode U+0300–U+036F).
 */
export const exerciseSearchKey = (text: string) =>
  normalizeExerciseName(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Tri alphabétique à la française (accents et majuscules bien placés) */
export const compareExerciseNames = (a: Exercise, b: Exercise) =>
  a.name.localeCompare(b.name, "fr-FR");
