import { SessionRunner } from "@/components/session/session-runner";
import { body, colors } from "@/constants/theme";
import type { LoadType, MeasureType } from "@/types/exercise";
import type { RecordPerf, SessionStep } from "@/types/session";
import { loadFromRow, scoreFromRow } from "@/utils/load";
import { bestChargeMax, bestVolumeMax } from "@/utils/records";
import { useKeepAwake } from "expo-keep-awake";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

// ---- Types bruts issus de la BDD ----

type BlockRow = {
  block_id: number;
  order_index: number;
  type: "exercise" | "rest";
  rest_between_sets: number | null;
  rest_seconds: number | null;
  exercise_id: number | null;
  exercise_name: string | null;
  exercise_type: MeasureType | null;
  exercise_load_type: LoadType | null;
};

type SetRow = {
  id: number;
  block_id: number;
  set_number: number;
  target_value: number;
  target_load_kg: number | null;
  target_band_id: number | null;
};

type PerfRow = {
  block_id: number;
  exercise_id: number;
  set_number: number;
  actual_value: number;
  load_kg: number | null;
  band_id: number | null;
  band_resistance: number | null;
};

// ---- Écran principal : charge l'entrainement, puis lance la séance ----
// Découpé en deux composants pour que <SessionRunner> ne soit affiché qu'une
// fois les séries chargées : à l'intérieur, l'étape courante existe toujours.
// (Le React Compiler lit les valeurs utilisées par les fonctions pendant le
// rendu pour les mémoïser : un `step` undefined pendant le chargement plantait.)

export default function SessionScreen() {
  // Garde l'écran allumé pendant toute la séance
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const workoutId = parseInt(id, 10);
  const db = useSQLiteContext();

  const [loading, setLoading] = useState(true);
  const [steps, setSteps] = useState<SessionStep[]>([]);

  // ---- Chargement + aplatissement de l'entrainement ----
  useEffect(() => {
    const load = async () => {
      const blockRows = await db.getAllAsync<BlockRow>(
        `SELECT
           wb.id AS block_id, wb.order_index, wb.type,
           wb.rest_between_sets, wb.rest_seconds,
           e.id AS exercise_id, e.name AS exercise_name, e.type AS exercise_type,
           e.load_type AS exercise_load_type
         FROM workout_blocks wb
         LEFT JOIN exercises e ON wb.exercise_id = e.id
         WHERE wb.workout_id = ?
         ORDER BY wb.order_index`,
        workoutId,
      );

      const setRows = await db.getAllAsync<SetRow>(
        `SELECT ws.id, ws.block_id, ws.set_number, ws.target_value,
                ws.target_load_kg, ws.target_band_id
         FROM workout_sets ws
         JOIN workout_blocks wb ON ws.block_id = wb.id
         WHERE wb.workout_id = ?
         ORDER BY ws.block_id, ws.set_number`,
        workoutId,
      );
      const setsByBlock: Record<number, SetRow[]> = {};
      for (const set of setRows) {
        if (!setsByBlock[set.block_id]) setsByBlock[set.block_id] = [];
        setsByBlock[set.block_id].push(set);
      }

      // Type de charge de chaque exercice, pour noter la difficulté des
      // performances passées
      const loadTypeOf = new Map<number, LoadType>();
      for (const block of blockRows) {
        if (block.exercise_id !== null) {
          loadTypeOf.set(block.exercise_id, block.exercise_load_type ?? "none");
        }
      }

      // Historique de ce workout, du plus récent au plus ancien, regroupé par
      // bloc + numéro de série (le même exercice peut revenir dans plusieurs
      // blocs : chacun a son historique). La résistance de l'élastique est
      // jointe : elle reste lisible même s'il a été archivé depuis.
      const perfRows = await db.getAllAsync<PerfRow>(
        `SELECT sp.block_id, sp.exercise_id, sp.set_number, sp.actual_value,
                sp.load_kg, sp.band_id, b.resistance_kg AS band_resistance
         FROM session_performances sp
         JOIN sessions s ON sp.session_id = s.id
         LEFT JOIN bands b ON sp.band_id = b.id
         WHERE s.workout_id = ? AND sp.block_id IS NOT NULL
           -- Charge inconnue (séances d'avant un passage sur élastique) :
           -- ni objectif, ni record
           AND sp.load_unknown = 0
         ORDER BY s.performed_at DESC, s.id DESC`,
        workoutId,
      );
      const perfsByKey = new Map<string, RecordPerf[]>();
      for (const row of perfRows) {
        const key = `${row.block_id}-${row.set_number}`;
        const perf: RecordPerf = {
          value: row.actual_value,
          load: loadFromRow(row.load_kg, row.band_id),
          score: scoreFromRow(loadTypeOf.get(row.exercise_id) ?? "none", row),
        };
        const list = perfsByKey.get(key);
        if (list) list.push(perf);
        else perfsByKey.set(key, [perf]);
      }

      // Aplatissement : on ne garde que les blocs "exercice", chacun avec son repos-après calculé
      const flatSteps: SessionStep[] = [];
      for (let b = 0; b < blockRows.length; b++) {
        const block = blockRows[b];
        if (block.type !== "exercise") continue;

        const sets = setsByBlock[block.block_id] ?? [];
        for (let i = 0; i < sets.length; i++) {
          const isLastSetOfBlock = i === sets.length - 1;
          let restAfter = 0;
          if (!isLastSetOfBlock) {
            restAfter = block.rest_between_sets ?? 0;
          } else {
            // Repos qui suivent le bloc. L'éditeur n'en permet plus qu'un,
            // mais un workout plus ancien peut en avoir plusieurs d'affilée :
            // on les additionne au lieu d'ignorer les suivants.
            for (
              let next = b + 1;
              next < blockRows.length && blockRows[next].type === "rest";
              next++
            ) {
              restAfter += blockRows[next].rest_seconds ?? 0;
            }
          }

          const history = perfsByKey.get(`${block.block_id}-${i + 1}`) ?? [];
          const last = history[0] ?? null; // le plus récent (tri DESC)
          // Records : du plus ancien au plus récent, pour garder la première
          // date en cas d'égalité
          const chronological = [...history].reverse();

          flatSteps.push({
            blockId: block.block_id,
            exerciseId: block.exercise_id!,
            exerciseName: block.exercise_name!,
            exerciseType: block.exercise_type!,
            loadType: block.exercise_load_type ?? "none",
            setNumber: i + 1,
            totalSets: sets.length,
            targetValue: last?.value ?? sets[i].target_value,
            targetLoad:
              last?.load ??
              loadFromRow(sets[i].target_load_kg, sets[i].target_band_id),
            previousValue: last?.value ?? null,
            previousLoad: last?.load ?? null,
            records: {
              chargeMax: bestChargeMax(chronological),
              volumeMax: bestVolumeMax(chronological),
            },
            restAfterSeconds: restAfter,
          });
        }
      }

      setSteps(flatSteps);
      setLoading(false);
    };

    load();
  }, [db, workoutId]);

  if (loading || steps.length === 0) {
    return (
      <View style={styles.centerContent}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.message}>
          {loading ? "Chargement..." : "Aucun exercice dans cet entrainement."}
        </Text>
      </View>
    );
  }

  return <SessionRunner workoutId={workoutId} steps={steps} />;
}

const styles = StyleSheet.create({
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: colors.background,
  },
  message: {
    ...body(400),
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
