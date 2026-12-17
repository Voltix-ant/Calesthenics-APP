import { SessionRunner } from "@/components/session/session-runner";
import { body, colors } from "@/constants/theme";
import type { Exercise } from "@/types/exercise";
import type { SessionStep } from "@/types/session";
import { loadExerciseHistory } from "@/utils/exercise-history";
import { NO_LOAD } from "@/utils/load";
import { useKeepAwake } from "expo-keep-awake";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

// Tentative : l'écran de séance pour une seule série d'un exercice, hors de
// tout workout (la séance est enregistrée sans workout).
// Objectif : le record de l'exercice, toutes séances confondues. Pour un
// exercice chargé, c'est la Charge max (même charge, reps ou temps à battre).
// La charge reste modifiable à la fin de la série, comme en séance.

export default function AttemptScreen() {
  // Garde l'écran allumé pendant la tentative
  useKeepAwake();

  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = parseInt(id, 10);
  const db = useSQLiteContext();
  // undefined : chargement ; null : exercice introuvable
  const [step, setStep] = useState<SessionStep | null | undefined>();

  useEffect(() => {
    const load = async () => {
      const exercise = await db.getFirstAsync<Exercise>(
        "SELECT id, name, type, load_type FROM exercises WHERE id = ?",
        exerciseId,
      );
      if (!exercise) {
        setStep(null);
        return;
      }
      const history = await loadExerciseHistory(
        db,
        exercise.id,
        exercise.load_type,
      );
      const record =
        exercise.load_type === "none" ? history.volumeMax : history.chargeMax;

      setStep({
        blockId: null, // une tentative ne vient d'aucun workout
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        exerciseType: exercise.type,
        loadType: exercise.load_type,
        setNumber: 1,
        totalSets: 1,
        // Sans record : mêmes valeurs par défaut que dans l'éditeur de workout
        targetValue: record?.value ?? (exercise.type === "reps" ? 10 : 30),
        targetLoad: record?.load ?? NO_LOAD,
        // Le récap compare la tentative au record
        previousValue: record?.value ?? null,
        previousLoad: record?.load ?? null,
        records: { chargeMax: history.chargeMax, volumeMax: history.volumeMax },
        restAfterSeconds: 0,
      });
    };
    load();
  }, [db, exerciseId]);

  if (!step) {
    return (
      <View style={styles.centerContent}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.message}>
          {step === undefined ? "Chargement..." : "Cet exercice n'existe plus."}
        </Text>
      </View>
    );
  }

  return <SessionRunner workoutId={null} steps={[step]} />;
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
