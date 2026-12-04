// SQLite stocke les dates en UTC sans suffixe (« 2026-11-18 14:32:00 ») :
// on ajoute le « Z » pour que le JS les lise comme UTC, puis on affiche en
// heure locale.
export const parseSqliteDate = (value: string) =>
  new Date(value.replace(" ", "T") + "Z");

/** « 18 nov. 2026 » */
export const formatShortDate = (value: string) =>
  parseSqliteDate(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** « 18 nov. » (axe du graphique) */
export const formatDayMonth = (value: string) =>
  parseSqliteDate(value).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
