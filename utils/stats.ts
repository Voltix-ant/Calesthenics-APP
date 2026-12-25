import type { SQLiteDatabase } from "expo-sqlite";

// Statistiques du Profil (inventaire §11). Les records battus et la meilleure
// flamme viennent de utils/recent-records.ts et utils/streak.ts.

export type Stats = {
  /** Date SQLite de la toute première séance ou tentative ; null si aucune */
  firstSessionAt: string | null;
  /** Séances d'entrainement (les tentatives n'en sont pas) */
  sessions: number;
  /** Séries réalisées, séances et tentatives confondues */
  sets: number;
  /** Répétitions des exercices en reps */
  reps: number;
  /** Durée totale des séances et tentatives dont la durée est connue (v10) */
  seconds: number;
};

export async function loadStats(db: SQLiteDatabase): Promise<Stats> {
  // Une séance sans aucune série ne compte pas (même règle que la flamme)
  const row = await db.getFirstAsync<{
    first_session_at: string | null;
    sessions: number;
    seconds: number;
  }>(
    `SELECT MIN(performed_at) AS first_session_at,
            COUNT(CASE WHEN workout_id IS NOT NULL THEN 1 END) AS sessions,
            COALESCE(SUM(duration_seconds), 0) AS seconds
     FROM sessions s
     WHERE EXISTS (SELECT 1 FROM session_performances sp
                   WHERE sp.session_id = s.id)`,
  );
  const sets = await db.getFirstAsync<{ sets: number; reps: number }>(
    `SELECT COUNT(*) AS sets,
            COALESCE(SUM(CASE WHEN e.type = 'reps' THEN sp.actual_value END), 0)
              AS reps
     FROM session_performances sp
     JOIN exercises e ON e.id = sp.exercise_id`,
  );
  return {
    firstSessionAt: row?.first_session_at ?? null,
    sessions: row?.sessions ?? 0,
    sets: sets?.sets ?? 0,
    reps: sets?.reps ?? 0,
    seconds: row?.seconds ?? 0,
  };
}

const numberFormat = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 1,
});

/** « 18 240 », « 2,5 » : nombres à la française */
export const formatStat = (value: number) => numberFormat.format(value);

/**
 * Temps total, en valeur + unité : « 45 » min sous l'heure, « 2,5 » h sous
 * 10 h, puis des heures rondes (« 65 » h). 0 → « 0 » h, comme la maquette.
 */
export function formatTrainingTime(seconds: number): {
  value: string;
  unit: string;
} {
  const minutes = Math.round(seconds / 60);
  if (minutes === 0) return { value: "0", unit: "h" };
  if (minutes < 60) return { value: String(minutes), unit: "min" };
  const hours = seconds / 3600;
  return {
    value: formatStat(
      hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours),
    ),
    unit: "h",
  };
}
