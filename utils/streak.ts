import type { SQLiteDatabase } from "expo-sqlite";

import { dayKey } from "@/utils/activity";
import { parseSqliteDate } from "@/utils/format-date";

// Flamme du Profil (inventaire §11) : nombre de semaines d'affilée où l'on a
// fait au moins N séances (N réglé dans Paramètres › Séances). Une semaine va
// du lundi au dimanche, en heure locale.
//
// Comptent les séances d'un entrainement et les séances « au feeling » :
// assez de tentatives rapprochées, hors de tout workout (freeSessionStarts).
// Ces dernières ne comptent que pour la flamme, pas dans les statistiques.
//
// La semaine en cours ne casse jamais la flamme : tant qu'elle n'est pas
// finie, la flamme compte les semaines d'avant, et elle l'ajoute dès que
// l'objectif est atteint.

/** Une séance au feeling : au moins 6 tentatives… */
const FREE_SESSION_ATTEMPTS = 6;
/** … en 2 heures au plus */
const FREE_SESSION_WINDOW_MS = 2 * 60 * 60 * 1000;

/** Séances par semaine, par lundi de la semaine (clé « 2026-12-21 ») */
export type SessionsByWeek = Map<string, number>;

/** Lundi 0 h (heure locale) de la semaine de `date` */
export function weekStart(date: Date) {
  // getDay() : 0 = dimanche, 1 = lundi… On recule jusqu'au lundi.
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - daysSinceMonday,
  );
}

/** Lundi de la semaine d'avant (new Date gère les changements d'heure) */
const previousWeek = (monday: Date) =>
  new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7);

/**
 * Début de chaque séance au feeling. `attempts` : heures des tentatives, de
 * la plus ancienne à la plus récente. `workouts` : début et fin des séances
 * d'un entrainement. (Le tout en millisecondes.)
 */
export function freeSessionStarts(
  attempts: number[],
  workouts: { start: number; end: number }[],
): number[] {
  // Des tentatives juste avant, pendant ou juste après un entrainement font
  // partie du même passage à la salle, déjà compté
  const free = attempts.filter(
    (time) =>
      !workouts.some(
        ({ start, end }) =>
          time >= start - FREE_SESSION_WINDOW_MS &&
          time <= end + FREE_SESSION_WINDOW_MS,
      ),
  );

  const starts: number[] = [];
  let i = 0;
  while (i + FREE_SESSION_ATTEMPTS <= free.length) {
    let last = i + FREE_SESSION_ATTEMPTS - 1;
    if (free[last] - free[i] > FREE_SESSION_WINDOW_MS) {
      i++;
      continue;
    }
    starts.push(free[i]);
    // Une longue séance ne compte qu'une fois : on passe toutes les
    // tentatives qui s'enchainent, jusqu'à une pause de plus de 2 h
    while (
      last + 1 < free.length &&
      free[last + 1] - free[last] <= FREE_SESSION_WINDOW_MS
    ) {
      last++;
    }
    i = last + 1;
  }
  return starts;
}

export async function loadSessionsByWeek(
  db: SQLiteDatabase,
): Promise<SessionsByWeek> {
  // Séances et tentatives avec au moins une série. La semaine se calcule en
  // JS : la date est stockée en UTC, une séance du dimanche à 23 h 30 doit
  // compter pour la semaine locale.
  const rows = await db.getAllAsync<{
    workout_id: number | null;
    performed_at: string;
    duration_seconds: number | null;
  }>(
    `SELECT s.workout_id, s.performed_at, s.duration_seconds
       FROM sessions s
      WHERE EXISTS (SELECT 1 FROM session_performances sp
                     WHERE sp.session_id = s.id)
      ORDER BY s.performed_at, s.id`,
  );

  const attempts: number[] = [];
  const workouts: { start: number; end: number }[] = [];
  for (const row of rows) {
    // L'heure enregistrée est celle de la fin
    const end = parseSqliteDate(row.performed_at).getTime();
    if (row.workout_id === null) attempts.push(end);
    else {
      const duration = (row.duration_seconds ?? 0) * 1000;
      workouts.push({ start: end - duration, end });
    }
  }

  const byWeek: SessionsByWeek = new Map();
  for (const time of [
    ...workouts.map((workout) => workout.end),
    ...freeSessionStarts(attempts, workouts),
  ]) {
    const key = dayKey(weekStart(new Date(time)));
    byWeek.set(key, (byWeek.get(key) ?? 0) + 1);
  }
  return byWeek;
}

export type WeekStreak = {
  /** Semaines d'affilée en cours */
  current: number;
  /** Plus longue série de semaines */
  best: number;
  /** Séances faites cette semaine, au feeling comprises */
  thisWeek: number;
};

export function computeWeekStreak(
  byWeek: SessionsByWeek,
  target: number,
  now = new Date(),
): WeekStreak {
  const count = (monday: Date) => byWeek.get(dayKey(monday)) ?? 0;
  const thisMonday = weekStart(now);
  const thisWeek = count(thisMonday);

  // En cours : cette semaine si l'objectif est atteint, puis les semaines
  // d'avant tant qu'elles l'ont atteint
  let current = 0;
  let monday = thisWeek >= target ? thisMonday : previousWeek(thisMonday);
  while (count(monday) >= target) {
    current++;
    monday = previousWeek(monday);
  }

  // Meilleure : de la première semaine avec une séance jusqu'à cette semaine
  // (comptée seulement si l'objectif est déjà atteint)
  let best = current;
  const keys = [...byWeek.keys()].sort();
  if (keys.length > 0) {
    const [year, month, day] = keys[0].split("-").map(Number);
    const first = new Date(year, month - 1, day);
    let run = 0;
    for (
      let week = thisMonday;
      week.getTime() >= first.getTime();
      week = previousWeek(week)
    ) {
      if (count(week) >= target) {
        run++;
        if (run > best) best = run;
      } else if (week.getTime() !== thisMonday.getTime()) {
        run = 0;
      }
    }
  }

  return { current, best, thisWeek };
}
