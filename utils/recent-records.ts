import type { SQLiteDatabase } from "expo-sqlite";

import type { LoadType, MeasureType } from "@/types/exercise";
import {
  historyFromRows,
  type HistoryPerf,
  type HistoryRow,
} from "@/utils/exercise-history";

// Derniers records battus, pour la carte du Profil (inventaire §11). Mêmes
// records que la page d'un exercice (§9), toutes séances et tentatives
// confondues : Charge max et Volume max pour un exercice chargé, « Record »
// (le plus de reps ou de temps) sinon.
//
// Un record est « battu » quand une séance fait strictement mieux que le
// record d'avant : la toute première séance d'un exercice n'en bat aucun.

export type RecordKind = "charge" | "volume" | "record";

export type BeatenRecord = {
  exerciseId: number;
  exerciseName: string;
  exerciseType: MeasureType;
  loadType: LoadType;
  kind: RecordKind;
  /** La série record */
  perf: HistoryPerf;
  /** Le record qu'elle a battu */
  previous: HistoryPerf;
};

type Row = HistoryRow & {
  exercise_id: number;
  exercise_name: string;
  exercise_type: MeasureType;
  load_type: LoadType;
};

/** Tous les records battus, du plus récent au plus ancien */
export async function loadBeatenRecords(
  db: SQLiteDatabase,
): Promise<BeatenRecord[]> {
  // Exercices archivés exclus : ils ne sont plus dans les listes
  const rows = await db.getAllAsync<Row>(
    `SELECT sp.exercise_id, e.name AS exercise_name,
            e.type AS exercise_type, e.load_type,
            s.id AS session_id, s.performed_at, s.workout_id,
            w.name AS workout_name,
            sp.actual_value, sp.load_kg, sp.band_id,
            b.resistance_kg AS band_resistance, sp.load_unknown
     FROM session_performances sp
     JOIN exercises e ON e.id = sp.exercise_id
     JOIN sessions s ON sp.session_id = s.id
     LEFT JOIN workouts w ON s.workout_id = w.id
     LEFT JOIN bands b ON sp.band_id = b.id
     WHERE e.archived = 0
     ORDER BY s.performed_at, s.id, sp.set_number`,
  );

  const byExercise = new Map<number, Row[]>();
  for (const row of rows) {
    const list = byExercise.get(row.exercise_id);
    if (list) list.push(row);
    else byExercise.set(row.exercise_id, [row]);
  }

  const records: BeatenRecord[] = [];
  for (const [exerciseId, exerciseRows] of byExercise) {
    const { exercise_name, exercise_type, load_type } = exerciseRows[0];
    const history = historyFromRows(exerciseRows, load_type);
    // `progression` : les records successifs ; chacun bat le précédent
    const add = (
      kind: RecordKind,
      progression: HistoryPerf[],
      skip: (perf: HistoryPerf) => boolean = () => false,
    ) => {
      for (let i = 1; i < progression.length; i++) {
        if (skip(progression[i])) continue;
        records.push({
          exerciseId,
          exerciseName: exercise_name,
          exerciseType: exercise_type,
          loadType: load_type,
          kind,
          perf: progression[i],
          previous: progression[i - 1],
        });
      }
    };

    if (load_type === "none") {
      add("record", history.volumeRecords);
    } else {
      add("charge", history.chargeRecords);
      // Une séance qui bat les deux records n'apparaît qu'une fois, pour la
      // charge (le record le plus parlant)
      const chargeSessions = new Set(
        history.chargeRecords.slice(1).map((perf) => perf.sessionId),
      );
      add("volume", history.volumeRecords, (perf) =>
        chargeSessions.has(perf.sessionId),
      );
    }
  }

  return records.sort(
    (a, b) =>
      b.perf.performedAt.localeCompare(a.perf.performedAt) ||
      b.perf.sessionId - a.perf.sessionId,
  );
}
