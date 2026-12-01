import type { LoadType } from "@/types/exercise";

/** Un élastique de la liste personnelle (table `bands`) */
export type Band = {
  id: number;
  name: string;
  /** Aide apportée, en kg (approximative) */
  resistance_kg: number;
  /** 1 = archivé : n'est plus proposé, mais reste lisible dans l'historique */
  archived: number;
};

/**
 * Charge d'une série. Seul le champ qui correspond au type de charge de
 * l'exercice compte : `kg` pour un exercice lesté (0 = sans lest), `bandId`
 * pour un exercice à élastique (null = sans élastique).
 */
export type SetLoad = { kg: number; bandId: number | null };

export const NO_LOAD: SetLoad = { kg: 0, bandId: null };

/** Lit les deux colonnes de charge d'une ligne de la base */
export const loadFromRow = (
  kg: number | null | undefined,
  bandId: number | null | undefined,
): SetLoad => ({ kg: kg ?? 0, bandId: bandId ?? null });

/** Valeurs à écrire dans les colonnes (kg, band_id) selon le type de charge */
export const loadToColumns = (
  loadType: LoadType,
  load: SetLoad,
): [number | null, number | null] => [
  loadType === "weight" ? load.kg : null,
  loadType === "band" ? load.bandId : null,
];

/**
 * Difficulté de la charge, en kg : plus c'est haut, plus c'est dur.
 * Lesté : le poids ajouté. Élastique : moins sa résistance (une aide),
 * 0 sans élastique. Sans charge : toujours 0.
 */
export function loadScore(
  loadType: LoadType,
  load: SetLoad,
  bandResistance: (bandId: number) => number | undefined,
): number {
  if (loadType === "weight") return load.kg;
  if (loadType === "band" && load.bandId !== null) {
    return -(bandResistance(load.bandId) ?? 0);
  }
  return 0;
}

/**
 * Score d'une performance lue dans la base, avec la résistance de son
 * élastique jointe dans la requête (`LEFT JOIN bands`) : marche aussi pour
 * un élastique archivé.
 */
export const scoreFromRow = (
  loadType: LoadType,
  row: {
    load_kg: number | null;
    band_id: number | null;
    band_resistance: number | null;
  },
) =>
  loadScore(
    loadType,
    loadFromRow(row.load_kg, row.band_id),
    () => row.band_resistance ?? 0,
  );

export const sameLoad =(loadType: LoadType, a: SetLoad, b: SetLoad) =>
  loadType === "weight"
    ? a.kg === b.kg
    : loadType === "band"
      ? a.bandId === b.bandId
      : true;

// ---- Affichage ----

/** « 22,5 », « 10 » : au plus deux décimales, virgule à la française */
export function formatKg(kg: number): string {
  const rounded = Math.round(kg * 100) / 100;
  return rounded.toString().replace(".", ",");
}

/** Lit une saisie (« 22,5 » ou « 22.5 »). Vide ou invalide → 0. */
export function parseKg(text: string): number {
  const value = parseFloat(text.replace(",", "."));
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100) / 100;
}

/** Saisie en cours : chiffres et une seule virgule, deux décimales au plus */
export function sanitizeKgInput(text: string): string {
  const cleaned = text.replace(".", ",").replace(/[^\d,]/g, "");
  const [whole, ...rest] = cleaned.split(",");
  if (rest.length === 0) return whole.slice(0, 4);
  return `${whole.slice(0, 4)},${rest.join("").slice(0, 2)}`;
}

/** « −15 kg » : la résistance d'un élastique, en négatif (c'est une aide) */
export const formatBandResistance = (band: Band) =>
  `−${formatKg(band.resistance_kg)} kg`;

/**
 * Charge lisible : « +10 kg », « Vert −15 kg », « Sans élastique ».
 * Chaîne vide pour un exercice sans charge.
 */
export function formatLoad(
  loadType: LoadType,
  load: SetLoad,
  bandById: (bandId: number) => Band | undefined,
): string {
  if (loadType === "weight") return `+${formatKg(load.kg)} kg`;
  if (loadType === "band") {
    if (load.bandId === null) return "Sans élastique";
    const band = bandById(load.bandId);
    return band ? `${band.name} ${formatBandResistance(band)}` : "Élastique";
  }
  return "";
}

/**
 * Charge sans le nom de l'élastique (pastilles de record) : « +32 kg »,
 * « −15 kg », « Sans élastique ».
 */
export function formatLoadCompact(
  loadType: LoadType,
  load: SetLoad,
  bandById: (bandId: number) => Band | undefined,
): string {
  if (loadType === "band" && load.bandId !== null) {
    const band = bandById(load.bandId);
    return band ? formatBandResistance(band) : "Élastique";
  }
  return formatLoad(loadType, load, bandById);
}

/** Version courte, pour les listes de séries : « +10 », « Vert », « Sans » */
export function formatLoadShort(
  loadType: LoadType,
  load: SetLoad,
  bandById: (bandId: number) => Band | undefined,
): string {
  if (loadType === "weight") return `+${formatKg(load.kg)}`;
  if (loadType === "band") {
    if (load.bandId === null) return "Sans";
    return bandById(load.bandId)?.name ?? "Élastique";
  }
  return "";
}

/**
 * Charges d'une suite de séries : « +10 kg » si elles sont toutes pareilles,
 * sinon « +10 - +10 - +12,5 kg » (ou « Vert - Vert - Jaune »).
 * Chaîne vide pour un exercice sans charge.
 */
export function formatLoadList(
  loadType: LoadType,
  loads: SetLoad[],
  bandById: (bandId: number) => Band | undefined,
): string {
  if (loadType === "none" || loads.length === 0) return "";
  const allSame = loads.every((l) => sameLoad(loadType, l, loads[0]));
  if (allSame) return formatLoad(loadType, loads[0], bandById);
  const parts = loads.map((l) => formatLoadShort(loadType, l, bandById));
  return loadType === "weight" ? `${parts.join(" - ")} kg` : parts.join(" - ");
}
