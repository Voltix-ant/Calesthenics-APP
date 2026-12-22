import type { SQLiteDatabase } from "expo-sqlite";

import type { LoadType } from "@/types/exercise";
import type { RecordPerf } from "@/types/session";
import { loadFromRow, scoreFromRow } from "@/utils/load";
import { bestChargeMax, bestVolumeMax } from "@/utils/records";

/** Une série réalisée, avec sa séance d'origine */
export type HistoryPerf = RecordPerf & {
  sessionId: number;
  /** Date SQLite (UTC, « 2026-11-18 14:32:00 ») */
  performedAt: string;
  /** Nom du workout ; null pour une tentative */
  workoutName: string | null;
  isAttempt: boolean;
};

export type ExerciseHistory = {
  /** Records absolus : toutes séances et tentatives confondues */
  chargeMax: HistoryPerf | null;
  volumeMax: HistoryPerf | null;
  /** Un point par séance ou tentative : sa meilleure série (règle Charge max) */
  points: HistoryPerf[];
  /**
   * Progression des records : une entrée par séance où le record a été battu
   * (sa série record), de la plus ancienne à la plus récente. La dernière est
   * le record actuel.
   */
  chargeRecords: HistoryPerf[];
  volumeRecords: HistoryPerf[];
  /**
   * Nombre de séances et tentatives où l'exercice a été fait, y compris
   * celles mises de côté (charge inconnue)
   */
  sessionCount: number;
};

/** Une série réalisée, telle que lue en base */
export type HistoryRow = {
  session_id: number;
  performed_at: string;
  workout_id: number | null;
  workout_name: string | null;
  actual_value: number;
  load_kg: number | null;
  band_id: number | null;
  band_resistance: number | null;
  load_unknown: number;
};

export async function loadExerciseHistory(
  db: SQLiteDatabase,
  exerciseId: number,
  loadType: LoadType,
): Promise<ExerciseHistory> {
  // Du plus ancien au plus récent : en cas d'égalité, un record garde la
  // première date où il a été atteint
  const rows = await db.getAllAsync<HistoryRow>(
    `SELECT s.id AS session_id, s.performed_at, s.workout_id,
            w.name AS workout_name,
            sp.actual_value, sp.load_kg, sp.band_id,
            b.resistance_kg AS band_resistance, sp.load_unknown
     FROM session_performances sp
     JOIN sessions s ON sp.session_id = s.id
     LEFT JOIN workouts w ON s.workout_id = w.id
     LEFT JOIN bands b ON sp.band_id = b.id
     WHERE sp.exercise_id = ?
     ORDER BY s.performed_at, s.id, sp.set_number`,
    exerciseId,
  );
  return historyFromRows(rows, loadType);
}

/**
 * Historique d'un exercice à partir de ses séries, du plus ancien au plus
 * récent. Sert aussi aux derniers records du Profil (utils/recent-records.ts).
 */
export function historyFromRows(
  rows: HistoryRow[],
  loadType: LoadType,
): ExerciseHistory {
  // Les séries à charge inconnue (faites avant un passage sur élastique) ne
  // comptent que dans le nombre de séances : ni records, ni graphique
  const known = rows.filter((row) => row.load_unknown === 0);
  const perfs: HistoryPerf[] = known.map((row) => ({
    value: row.actual_value,
    load: loadFromRow(row.load_kg, row.band_id),
    score: scoreFromRow(loadType, row),
    sessionId: row.session_id,
    performedAt: row.performed_at,
    workoutName: row.workout_name,
    isAttempt: row.workout_id === null,
  }));

  // Regroupe les séries par séance, dans l'ordre chronologique
  const bySession = new Map<number, HistoryPerf[]>();
  for (const perf of perfs) {
    const list = bySession.get(perf.sessionId);
    if (list) list.push(perf);
    else bySession.set(perf.sessionId, [perf]);
  }
  const sessions = [...bySession.values()];
  const points = sessions.map((sets) => bestChargeMax(sets)!);

  return {
    chargeMax: bestChargeMax(perfs),
    volumeMax: bestVolumeMax(perfs),
    points,
    chargeRecords: recordProgression(sessions, bestChargeMax),
    volumeRecords: recordProgression(sessions, bestVolumeMax),
    sessionCount: new Set(rows.map((row) => row.session_id)).size,
  };
}

/**
 * Séances où le record a été battu, dans l'ordre : pour chacune, sa meilleure
 * série, qui fait strictement mieux que le record d'avant. Une égalité ne
 * compte pas : le record garde la première date où il a été atteint.
 */
function recordProgression(
  sessions: HistoryPerf[][],
  best: (perfs: HistoryPerf[]) => HistoryPerf | null,
): HistoryPerf[] {
  const records: HistoryPerf[] = [];
  for (const sets of sessions) {
    const candidate = best(sets)!;
    const current = records.at(-1);
    // `best` garde le premier en cas d'égalité : le candidat ne l'emporte que
    // s'il fait strictement mieux que le record actuel
    if (current === undefined || best([current, candidate]) === candidate) {
      records.push(candidate);
    }
  }
  return records;
}
