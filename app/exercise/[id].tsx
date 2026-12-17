import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Archive,
  ArrowLeft,
  Pencil,
  Target,
  Trash2,
} from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBands } from "@/components/bands-provider";
import { ProgressChart } from "@/components/exercise/progress-chart";
import { RecordCards } from "@/components/exercise/record-cards";
import { ExerciseSheet } from "@/components/exercise-sheet";
import { Chip } from "@/components/ui/chip";
import { useDialog } from "@/components/ui/dialog";
import { FireButton } from "@/components/ui/fire-button";
import { Neu } from "@/components/ui/neu";
import { rise } from "@/constants/animations";
import {
  body,
  colors,
  display,
  em,
  pressed,
  screenTop,
} from "@/constants/theme";
import { LOAD_LABELS, MEASURE_LABELS, type Exercise } from "@/types/exercise";
import {
  loadExerciseHistory,
  type ExerciseHistory,
} from "@/utils/exercise-history";
import { formatLoadCompact } from "@/utils/load";

// Page d'un exercice (inventaire §9) : infos, records absolus (toutes
// séances et tentatives confondues), tentative, graphique d'évolution.

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = parseInt(id, 10);
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { bandById } = useBands();
  const showDialog = useDialog();

  // undefined : pas encore lu ; null : exercice introuvable
  const [exercise, setExercise] = useState<Exercise | null | undefined>();
  const [history, setHistory] = useState<ExerciseHistory | null>(null);
  const [editing, setEditing] = useState(false);
  // Nombre de workouts dont un bloc utilise cet exercice
  const [workoutCount, setWorkoutCount] = useState(0);

  const loadExercise = async () => {
    const row = await db.getFirstAsync<Exercise>(
      "SELECT id, name, type, load_type FROM exercises WHERE id = ?",
      exerciseId,
    );
    if (row) {
      const usage = await db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(DISTINCT workout_id) AS n FROM workout_blocks
         WHERE exercise_id = ?`,
        row.id,
      );
      setWorkoutCount(usage?.n ?? 0);
      setHistory(await loadExerciseHistory(db, row.id, row.load_type));
    }
    setExercise(row);
  };

  // ---- Suppression ou archivage ----
  // Un exercice jamais utilisé (dans aucun workout, aucune série réalisée,
  // tentatives comprises) est supprimé. Sinon il est archivé : caché des
  // listes, mais toujours en base, pour que ses workouts et son historique
  // restent intacts.
  const canDelete = workoutCount === 0 && (history?.sessionCount ?? 0) === 0;

  const removeExercise = async () => {
    if (!exercise) return;
    try {
      if (canDelete) {
        await db.runAsync("DELETE FROM exercises WHERE id = ?", exercise.id);
      } else {
        await db.runAsync(
          "UPDATE exercises SET archived = 1 WHERE id = ?",
          exercise.id,
        );
      }
    } catch {
      showDialog({
        title: "Erreur",
        message: canDelete
          ? "L'exercice n'a pas pu être supprimé."
          : "L'exercice n'a pas pu être archivé.",
      });
      return;
    }
    router.back();
  };

  const handleRemove = () => {
    if (!exercise) return;
    if (canDelete) {
      showDialog({
        title: `Supprimer « ${exercise.name} » ?`,
        message: "Il n'a jamais été utilisé : il sera supprimé définitivement.",
        buttons: [
          { text: "Annuler", style: "cancel" },
          { text: "Supprimer", style: "destructive", onPress: removeExercise },
        ],
      });
      return;
    }
    const reason =
      workoutCount > 0
        ? `est utilisé dans ${workoutCount} workout${workoutCount > 1 ? "s" : ""}`
        : "a déjà été réalisé";
    showDialog({
      title: `Archiver « ${exercise.name} » ?`,
      message: `Cet exercice ${reason} : il sera archivé, pas supprimé. Il disparaîtra de ta liste d'exercices et ne sera plus proposé dans un nouveau workout. Tes workouts, ton historique et tes records restent intacts.`,
      buttons: [
        { text: "Annuler", style: "cancel" },
        { text: "Archiver", style: "destructive", onPress: removeExercise },
      ],
    });
  };

  // Recharge à chaque retour sur l'écran (après une tentative, par exemple).
  // Pas de useCallback : le React Compiler mémoïse déjà cette fonction.
  useFocusEffect(() => {
    loadExercise();
  });

  const enter = (delay: number) => (reducedMotion ? undefined : rise(delay));

  // Objectif de la tentative : battre la Charge max (exercice chargé) ou le
  // record (exercice sans charge)
  const objectiveLine = () => {
    if (!exercise || !history) return null;
    const unit = exercise.type === "reps" ? "reps" : "sec";
    if (exercise.load_type === "none") {
      return history.volumeMax ? (
        <Text style={styles.objective}>
          Objectif : battre{" "}
          <Text style={styles.objectiveStrong}>
            {history.volumeMax.value} {unit}
          </Text>
        </Text>
      ) : null;
    }
    const record = history.chargeMax;
    if (!record) {
      return (
        <Text style={styles.objective}>
          Pas encore d'objectif : tu indiqueras ta charge à la fin de la série.
        </Text>
      );
    }
    const timeSuffix = exercise.type === "time" ? " sec" : "";
    const bandName =
      record.load.bandId !== null
        ? bandById(record.load.bandId)?.name
        : undefined;
    return (
      <Text style={styles.objective}>
        Objectif : battre{" "}
        <Text style={styles.objectiveStrong}>
          {formatLoadCompact(exercise.load_type, record.load, bandById)} ×{" "}
          {record.value}
          {timeSuffix}
        </Text>
        {bandName ? ` (élastique ${bandName})` : ""}
      </Text>
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.header, { paddingTop: screenTop(40, insets.top) }]}>
        <Neu
          variant="up-sm"
          style={styles.iconButton}
          pressedStyle={pressed}
          onPress={() => router.back()}
          accessibilityLabel="Retour"
        >
          <ArrowLeft size={22} strokeWidth={2} color={colors.text} />
        </Neu>
        {exercise && (
          <Neu
            variant="up-sm"
            style={styles.iconButton}
            pressedStyle={pressed}
            onPress={() => setEditing(true)}
            accessibilityLabel="Modifier l'exercice"
          >
            <Pencil size={20} strokeWidth={2} color={colors.tabActive} />
          </Neu>
        )}
      </View>

      {exercise === undefined || (exercise && !history) ? (
        <Text style={styles.message}>Chargement...</Text>
      ) : exercise === null || !history ? (
        <Text style={styles.message}>Cet exercice n'existe plus.</Text>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 40 + insets.bottom },
          ]}
        >
          <Animated.View style={styles.intro} entering={enter(0)}>
            <Text style={styles.name} role="heading">
              {exercise.name}
            </Text>
            <View style={styles.chips}>
              <Chip style={styles.chip}>
                <Text style={styles.chipText}>
                  {MEASURE_LABELS[exercise.type]}
                </Text>
              </Chip>
              {exercise.load_type !== "none" && (
                <Chip style={styles.chip}>
                  <Text style={[styles.chipText, styles.loadChipText]}>
                    {LOAD_LABELS[exercise.load_type]}
                  </Text>
                </Chip>
              )}
            </View>
          </Animated.View>

          <Animated.View entering={enter(80)}>
            <RecordCards
              exercise={exercise}
              chargeMax={history.chargeMax}
              volumeMax={history.volumeMax}
            />
          </Animated.View>

          <Animated.View style={styles.attempt} entering={enter(160)}>
            <FireButton
              label="Faire une tentative"
              icon={<Target size={20} strokeWidth={2} color={colors.onFire} />}
              onPress={() =>
                router.push({
                  pathname: "/attempt/[id]",
                  params: { id: exercise.id.toString() },
                })
              }
              style={styles.attemptButton}
              labelStyle={styles.attemptLabel}
            />
            {objectiveLine()}
          </Animated.View>

          <Animated.View entering={enter(240)}>
            <ProgressChart exercise={exercise} points={history.points} />
          </Animated.View>

          {/* Supprimé s'il n'a jamais servi, archivé sinon : le libellé
              annonce ce qui va se passer */}
          <Animated.View entering={enter(320)}>
            <Neu
              variant="up-sm"
              surface="flat"
              style={styles.removeButton}
              pressedStyle={pressed}
              onPress={handleRemove}
            >
              {canDelete ? (
                <Trash2 size={18} strokeWidth={2} color={colors.destructive} />
              ) : (
                <Archive size={18} strokeWidth={2} color={colors.destructive} />
              )}
              <Text style={styles.removeLabel}>
                {canDelete ? "Supprimer l'exercice" : "Archiver l'exercice"}
              </Text>
            </Neu>
          </Animated.View>
        </ScrollView>
      )}

      {exercise && history && (
        <ExerciseSheet
          visible={editing}
          exercise={exercise}
          sessionCount={history.sessionCount}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            loadExercise();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    ...body(400),
    fontSize: 16,
    color: colors.textSecondary,
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  content: { paddingTop: 12, paddingHorizontal: 24, gap: 24 },
  intro: { gap: 12 },
  name: {
    ...display(700),
    fontSize: 36,
    lineHeight: 36 * 1.05,
    letterSpacing: em(-0.015, 36),
  },
  chips: { flexDirection: "row", gap: 8 },
  chip: { height: 30, paddingHorizontal: 12, gap: 6 },
  chipText: { ...body(600), fontSize: 13, color: colors.textSecondary },
  loadChipText: { color: colors.firstTime },
  attempt: { gap: 10 },
  attemptButton: { height: 62, borderRadius: 20 },
  attemptLabel: { fontSize: 17 },
  objective: {
    ...body(400),
    fontSize: 13,
    color: colors.textTertiary,
    textAlign: "center",
  },
  objectiveStrong: { ...body(600), color: colors.text },
  removeButton: {
    height: 56,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  removeLabel: { ...body(600), fontSize: 16, color: colors.destructive },
});
