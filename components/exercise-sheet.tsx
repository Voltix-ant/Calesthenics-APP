import { useSQLiteContext } from "expo-sqlite";
import { Info, TriangleAlert } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { KeyboardAvoidingContainer } from "@/components/keyboard-avoiding-container";
import { useDialog } from "@/components/ui/dialog";
import { FireButton } from "@/components/ui/fire-button";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { body, colors, display, em, screenBottom } from "@/constants/theme";
import {
  LOAD_LABELS,
  MEASURE_LABELS,
  normalizeExerciseName,
  type Exercise,
  type LoadType,
  type MeasureType,
} from "@/types/exercise";

// Feuille du bas pour créer ou modifier un exercice (inventaire §10).
//
// Règle de verrouillage : on ne montre que ce qui peut encore changer.
// - création, ou exercice jamais réalisé : nom, type de mesure, type de charge ;
// - déjà réalisé, charge « Aucune » : nom, et la charge peut passer une seule
//   fois à « Lesté » ou « Élastique » (les anciennes séries comptent alors
//   comme faites sans charge, l'historique reste juste) ;
// - déjà réalisé avec une charge : nom seul.

const SHEET_EASING = Easing.bezier(0.2, 0.8, 0.2, 1);
const OPEN_MS = 450;
const CLOSE_MS = 250;

const MEASURE_OPTIONS = (["reps", "time"] as const).map((value) => ({
  value,
  label: MEASURE_LABELS[value],
}));
const LOAD_OPTIONS = (["none", "weight", "band"] as const).map((value) => ({
  value,
  label: LOAD_LABELS[value],
}));

type ExerciseSheetProps = {
  visible: boolean;
  /** Exercice à modifier ; absent = création */
  exercise?: Exercise;
  /** Nombre de séances (ou tentatives) où l'exercice a été réalisé */
  sessionCount?: number;
  /** Fermeture sans enregistrer */
  onClose: () => void;
  /** Après enregistrement, avec l'id de l'exercice créé ou modifié */
  onSaved: (exerciseId: number) => void;
};

// Le contenu n'existe que pendant que la feuille est ouverte : son state
// (champs saisis) repart donc de zéro à chaque ouverture.
export function ExerciseSheet(props: ExerciseSheetProps) {
  if (!props.visible) return null;
  return <SheetModal {...props} />;
}

function SheetModal({
  exercise,
  sessionCount = 0,
  onClose,
  onSaved,
}: ExerciseSheetProps) {
  const db = useSQLiteContext();
  const showDialog = useDialog();
  const insets = useSafeAreaInsets();

  const isEdit = exercise !== undefined;
  const performed = isEdit && sessionCount > 0;
  const originalLoad = exercise?.load_type ?? "none";
  const showMeasure = !performed;
  const showLoad = !performed || originalLoad === "none";

  const [name, setName] = useState(exercise?.name ?? "");
  const [measure, setMeasure] = useState<MeasureType>(exercise?.type ?? "reps");
  const [load, setLoad] = useState<LoadType>(exercise?.load_type ?? "none");
  const [nameTaken, setNameTaken] = useState(false);
  const [saving, setSaving] = useState(false);

  // Passage unique « Aucune → charge » d'un exercice déjà réalisé. Revenir
  // sur « Aucune » avant d'enregistrer annule le changement.
  const firstLoadChange = performed && originalLoad === "none" && load !== "none";

  // ---- Animations : la feuille monte du bas, le voile apparaît en fondu ----
  // progress : 0 = fermée, 1 = ouverte. La hauteur de la feuille, mesurée,
  // sert à la faire partir exactement de sous l'écran.
  const progress = useSharedValue(0);
  const sheetHeight = useSharedValue(1000);
  const closingRef = useRef(false);

  useEffect(() => {
    progress.set(withTiming(1, { duration: OPEN_MS, easing: SHEET_EASING }));
  }, [progress]);

  const veilStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * (OPEN_MS / 300)),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * sheetHeight.value }],
  }));

  // Redescend la feuille, puis exécute `after` (qui la démonte)
  const closeThen = (after: () => void) => {
    if (closingRef.current) return;
    closingRef.current = true;
    progress.set(
      withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.ease) }, () =>
        scheduleOnRN(after),
      ),
    );
  };
  const cancel = () => closeThen(onClose);

  // ---- Enregistrement ----

  const write = async (trimmed: string) => {
    setSaving(true);
    try {
      let id: number;
      if (isEdit) {
        // Les champs masqués gardent leur valeur d'origine (state initial)
        await db.runAsync(
          "UPDATE exercises SET name = ?, type = ?, load_type = ? WHERE id = ?",
          trimmed,
          measure,
          load,
          exercise.id,
        );
        id = exercise.id;
      } else {
        const result = await db.runAsync(
          "INSERT INTO exercises (name, type, load_type) VALUES (?, ?, ?)",
          trimmed,
          measure,
          load,
        );
        id = result.lastInsertRowId;
      }
      closeThen(() => onSaved(id));
    } catch {
      setSaving(false);
      showDialog({
        title: "Erreur",
        message: "L'exercice n'a pas pu être enregistré.",
      });
    }
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (trimmed === "" || saving) return;

    // Nom déjà pris par un autre exercice, sans tenir compte des majuscules
    const others = await db.getAllAsync<{ id: number; name: string }>(
      "SELECT id, name FROM exercises",
    );
    const wanted = normalizeExerciseName(trimmed);
    if (
      others.some(
        (row) =>
          row.id !== exercise?.id && normalizeExerciseName(row.name) === wanted,
      )
    ) {
      setNameTaken(true);
      return;
    }

    if (!firstLoadChange) {
      await write(trimmed);
      return;
    }

    // Choix définitif : on demande confirmation au moment d'enregistrer
    const weighted = load === "weight";
    const sessions =
      sessionCount === 1
        ? "Ta séance passée comptera comme faite"
        : `Tes ${sessionCount} séances passées compteront comme faites`;
    showDialog({
      title: weighted
        ? `Passer « ${trimmed} » en lesté ?`
        : `Passer « ${trimmed} » sur élastique ?`,
      message: `Cet exercice a déjà été réalisé. Ce choix est définitif : tu ne pourras plus revenir à « Aucune » ni passer à « ${
        weighted ? "Élastique" : "Lesté"
      } ». ${sessions} ${weighted ? "à +0 kg" : "sans élastique"}.`,
      buttons: [
        { text: "Annuler", style: "cancel" },
        {
          text: weighted ? "Passer en lesté" : "Passer sur élastique",
          onPress: () => write(trimmed),
        },
      ],
    });
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={cancel}
      // Le voile passe aussi sous les barres système
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
      />

      {/* Le clavier pousse la feuille vers le haut */}
      <KeyboardAvoidingContainer>
        {/* Zone au-dessus de la feuille : un appui sur le voile la ferme */}
        <Pressable
          style={styles.veilArea}
          onPress={cancel}
          accessibilityLabel="Fermer"
          accessibilityRole="button"
        />
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: screenBottom(26, insets.bottom) },
            sheetStyle,
          ]}
          onLayout={(e) => sheetHeight.set(e.nativeEvent.layout.height)}
          role="dialog"
          accessibilityLabel={isEdit ? "Modifier l'exercice" : "Nouvel exercice"}
        >
          <View style={styles.handle} />

          <View style={styles.titleBlock}>
            <Text style={styles.title} role="heading">
              {isEdit ? "Modifier l'exercice" : "Nouvel exercice"}
            </Text>
            {isEdit && !performed && (
              <View style={styles.note}>
                <Info
                  size={14}
                  strokeWidth={2}
                  color={colors.textTertiary}
                  style={styles.noteIcon}
                />
                <Text style={styles.noteText}>
                  Jamais réalisé : tout reste modifiable.
                </Text>
              </View>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Nom</Text>
            <NeuTextInput
              containerStyle={styles.nameField}
              style={styles.nameInput}
              value={name}
              onChangeText={(text) => {
                setName(text);
                setNameTaken(false);
              }}
              placeholder={isEdit ? undefined : "Ex: Tractions"}
              maxLength={60}
              accessibilityLabel="Nom"
            />
            {nameTaken && (
              <Text style={styles.error}>Un exercice porte déjà ce nom.</Text>
            )}
          </View>

          {showMeasure && (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Type de mesure</Text>
              <SegmentedControl
                options={MEASURE_OPTIONS}
                value={measure}
                onChange={setMeasure}
                accessibilityLabel="Type de mesure"
              />
            </View>
          )}

          {showLoad && (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Type de charge</Text>
              <SegmentedControl
                options={LOAD_OPTIONS}
                value={load}
                onChange={setLoad}
                accessibilityLabel="Type de charge"
              />
              {firstLoadChange && (
                <View style={styles.note}>
                  <TriangleAlert
                    size={14}
                    strokeWidth={2}
                    color={colors.firstTime}
                    style={styles.noteIcon}
                  />
                  <Text style={[styles.noteText, styles.warning]}>
                    Possible une seule fois : une fois enregistrée, la charge ne
                    pourra plus changer.
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.actions}>
            <FireButton
              label={isEdit ? "Enregistrer" : "Créer l'exercice"}
              onPress={handleSave}
              disabled={saving}
              style={styles.saveButton}
              labelStyle={styles.saveLabel}
            />
            <Pressable
              style={styles.cancel}
              onPress={cancel}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Annuler</Text>
            </Pressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingContainer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: "rgba(10,8,7,0.72)" },
  veilArea: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: colors.background,
    boxShadow:
      "0 -18px 50px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,236,220,0.05)",
    paddingTop: 12,
    paddingHorizontal: 24,
    gap: 20,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#3A3532",
  },
  titleBlock: { gap: 8 },
  title: { ...display(700), fontSize: 22 },
  note: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  noteIcon: { marginTop: 2 },
  noteText: {
    ...body(400),
    flex: 1,
    fontSize: 13,
    lineHeight: 13 * 1.45,
    color: colors.textTertiary,
  },
  warning: { color: colors.firstTime },
  field: { gap: 10 },
  fieldLabel: {
    ...body(600),
    fontSize: 12,
    letterSpacing: em(0.12, 12),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  nameField: {
    height: 56,
    paddingHorizontal: 18,
    borderRadius: 18,
    justifyContent: "center",
  },
  nameInput: { ...body(600), fontSize: 17 },
  error: { ...body(500), fontSize: 13, color: colors.destructive },
  actions: { alignItems: "center", gap: 4, paddingTop: 4 },
  saveButton: { alignSelf: "stretch", height: 60, borderRadius: 20 },
  saveLabel: { fontSize: 17 },
  cancel: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  cancelText: { ...body(600), fontSize: 15, color: colors.textSecondary },
});
