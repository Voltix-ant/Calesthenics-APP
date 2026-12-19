import type { SQLiteDatabase } from "expo-sqlite";

import { parseSqliteDate } from "@/utils/format-date";

// Activité jour par jour, pour le calendrier du profil (inventaire §11).
// Une série réalisée = 1 point, en séance comme en tentative.

export type DayActivity = {
  /** Nombre de séries réalisées ce jour-là */
  sets: number;
  /** Workouts faits ce jour-là, dans l'ordre, sans doublon */
  workouts: string[];
  /** Nombre de tentatives faites ce jour-là */
  attempts: number;
};

/** Activité de chaque jour actif, par clé de jour local (« 2026-12-09 ») */
export type ActivityByDay = Map<string, DayActivity>;

/** Clé d'un jour, en heure locale */
export function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Niveau de couleur d'une case (0 à 4), par paliers fixes : une case garde
 * le même sens d'une année à l'autre. Une séance typique (4 à 6 exercices de
 * 3 séries) tombe au niveau 3.
 */
export function activityLevel(sets: number): 0 | 1 | 2 | 3 | 4 {
  if (sets <= 0) return 0;
  if (sets <= 5) return 1; // tentatives, petite séance
  if (sets <= 14) return 2;
  if (sets < TOP_LEVEL_SETS) return 3; // séance normale
  return 4; // grosse journée
}

/** Séries à partir desquelles une journée atteint le niveau maximal */
export const TOP_LEVEL_SETS = 25;

type Row = {
  performed_at: string;
  workout_id: number | null;
  workout_name: string | null;
  sets: number;
};

export async function loadActivity(db: SQLiteDatabase): Promise<ActivityByDay> {
  // Une ligne par séance ou tentative, avec son nombre de séries. Le jour se
  // calcule en JS : la date est stockée en UTC, et une séance à 0 h 30 doit
  // compter pour le jour local.
  const rows = await db.getAllAsync<Row>(
    `SELECT s.performed_at, s.workout_id, w.name AS workout_name,
            COUNT(sp.id) AS sets
     FROM sessions s
     JOIN session_performances sp ON sp.session_id = s.id
     LEFT JOIN workouts w ON s.workout_id = w.id
     GROUP BY s.id
     ORDER BY s.performed_at, s.id`,
  );

  const byDay: ActivityByDay = new Map();
  for (const row of rows) {
    const key = dayKey(parseSqliteDate(row.performed_at));
    let day = byDay.get(key);
    if (!day) {
      day = { sets: 0, workouts: [], attempts: 0 };
      byDay.set(key, day);
    }
    day.sets += row.sets;
    if (row.workout_id === null) day.attempts += 1;
    else if (row.workout_name && !day.workouts.includes(row.workout_name)) {
      day.workouts.push(row.workout_name);
    }
  }
  return byDay;
}
