import type { SQLiteDatabase } from "expo-sqlite";

import { dayKey } from "@/utils/activity";
import { parseSqliteDate } from "@/utils/format-date";

// Flamme du Profil (inventaire §11) : nombre de semaines d'affilée où l'on a
// fait au moins N séances (N réglé dans Paramètres › Séances). Une semaine va
// du lundi au dimanche, en heure locale. Seules les séances d'un entrainement
// comptent, pas les tentatives (une seule série).
//
// La semaine en cours ne casse jamais la flamme : tant qu'elle n'est pas
// finie, la flamme compte les semaines d'avant, et elle l'ajoute dès que
// l'objectif est atteint.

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

export async function loadSessionsByWeek(
  db: SQLiteDatabase,
): Promise<SessionsByWeek> {
  // Séances d'un entrainement avec au moins une série. La semaine se calcule
  // en JS : la date est stockée en UTC, une séance du dimanche à 23 h 30
  // doit compter pour la semaine locale.
  const rows = await db.getAllAsync<{ performed_at: string }>(
    `SELECT s.performed_at
       FROM sessions s
      WHERE s.workout_id IS NOT NULL
        AND EXISTS (SELECT 1 FROM session_performances sp
                     WHERE sp.session_id = s.id)`,
  );
  const byWeek: SessionsByWeek = new Map();
  for (const row of rows) {
    const key = dayKey(weekStart(parseSqliteDate(row.performed_at)));
    byWeek.set(key, (byWeek.get(key) ?? 0) + 1);
  }
  return byWeek;
}

export type WeekStreak = {
  /** Semaines d'affilée en cours */
  current: number;
  /** Plus longue série de semaines */
  best: number;
  /** Séances faites cette semaine */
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
