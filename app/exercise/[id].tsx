import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ArrowLeft, Pencil } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExerciseSheet } from "@/components/exercise-sheet";
import { Chip } from "@/components/ui/chip";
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

// Page d'un exercice (inventaire §9). Pour l'instant : ses infos et sa
// modification. Records, tentative et graphique d'évolution viendront une
// fois la charge (poids / élastique) enregistrée dans les séances.

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = parseInt(id, 10);
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  // undefined : pas encore lu ; null : exercice introuvable
  const [exercise, setExercise] = useState<Exercise | null | undefined>();
  // Nombre de séances (et plus tard de tentatives) où il a été réalisé
  const [sessionCount, setSessionCount] = useState(0);
  const [editing, setEditing] = useState(false);

  const loadExercise = async () => {
    const row = await db.getFirstAsync<Exercise>(
      "SELECT id, name, type, load_type FROM exercises WHERE id = ?",
      exerciseId,
    );
    const count = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(DISTINCT session_id) AS n FROM session_performances WHERE exercise_id = ?",
      exerciseId,
    );
    setExercise(row);
    setSessionCount(count?.n ?? 0);
  };

  // Recharge à chaque retour sur l'écran.
  // Pas de useCallback : le React Compiler mémoïse déjà cette fonction.
  useFocusEffect(() => {
    loadExercise();
  });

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

      {exercise === undefined ? (
        <Text style={styles.message}>Chargement...</Text>
      ) : exercise === null ? (
        <Text style={styles.message}>Cet exercice n'existe plus.</Text>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 40 + insets.bottom },
          ]}
        >
          <Animated.View
            style={styles.intro}
            entering={reducedMotion ? undefined : rise()}
          >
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
        </ScrollView>
      )}

      {exercise && (
        <ExerciseSheet
          visible={editing}
          exercise={exercise}
          sessionCount={sessionCount}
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
});
