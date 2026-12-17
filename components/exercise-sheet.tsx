import { useSQLiteContext } from "expo-sqlite";
import { Info, TriangleAlert } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { BottomSheet, type CloseSheet } from "@/components/ui/bottom-sheet";
import { useDialog } from "@/components/ui/dialog";
import { FireButton } from "@/components/ui/fire-button";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { body, colors, display, em } from "@/constants/theme";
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
// - déjà réalisé, au « Poids du corps » : nom, et la charge peut passer une seule
//   fois à « Lesté » ou « Élastique » (les anciennes séries comptent alors
//   comme faites sans charge, l'historique reste juste) ;
// - déjà réalisé avec une charge : nom seul.

export const MEASURE_OPTIONS = (["reps", "time"] as const).map((value) => ({
  value,
  label: MEASURE_LABELS[value],
}));
export const LOAD_OPTIONS = (["none", "weight", "band"] as const).map(
  (value) => ({ value, label: LOAD_LABELS[value] }),
);

/**
 * Nom déjà pris par un autre exercice, sans tenir compte des majuscules.
 * Les exercices archivés ne comptent pas : on peut recréer un « Dips » neuf
 * après avoir archivé l'ancien.
 */
export async function isExerciseNameTaken(
  db: ReturnType<typeof useSQLiteContext>,
  name: string,
  exceptId?: number,
) {
  const rows = await db.getAllAsync<{ id: number; name: string }>(
    "SELECT id, name FROM exercises WHERE archived = 0",
  );
  const wanted = normalizeExerciseName(name);
  return rows.some(
    (row) => row.id !== exceptId && normalizeExerciseName(row.name) === wanted,
  );
}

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

export function ExerciseSheet({
  visible,
  onClose,
  ...props
}: ExerciseSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      accessibilityLabel={
        props.exercise ? "Modifier l'exercice" : "Nouvel exercice"
      }
    >
      {(close) => <ExerciseSheetContent {...props} close={close} />}
    </BottomSheet>
  );
}

function ExerciseSheetContent({
  exercise,
  sessionCount = 0,
  onSaved,
  close,
}: Omit<ExerciseSheetProps, "visible" | "onClose"> & { close: CloseSheet }) {
  const db = useSQLiteContext();
  const showDialog = useDialog();

  const isEdit = exercise !== undefined;
  const performed = isEdit && sessionCount > 0;
  const originalLoad = exercise?.load_type ?? "none";
  const showMeasure = !performed;
  const showLoad = !performed || originalLoad === "none";

  const [name, setName] = useState(exercise?.name ?? "");
  const [measure, setMeasure] = useState<MeasureType>(exercise?.type ?? "reps");
  const [load, setLoad] = useState<LoadType>(originalLoad);
  const [nameTaken, setNameTaken] = useState(false);
  const [saving, setSaving] = useState(false);

  // Passage unique « Poids du corps → charge » d'un exercice déjà réalisé.
  // Revenir sur « Poids du corps » avant d'enregistrer annule le changement.
  const firstLoadChange =
    performed && originalLoad === "none" && load !== "none";

  const write = async (trimmed: string) => {
    setSaving(true);
    try {
      let id: number;
      if (isEdit) {
        await db.withTransactionAsync(async () => {
          // Les champs masqués gardent leur valeur d'origine (state initial)
          await db.runAsync(
            "UPDATE exercises SET name = ?, type = ?, load_type = ? WHERE id = ?",
            trimmed,
            measure,
            load,
            exercise.id,
          );
          // Passage sur élastique : on ne sait pas lequel servait avant. Les
          // séances passées sont mises de côté (charge inconnue) : elles
          // restent dans l'historique, sans compter pour les records.
          if (firstLoadChange && load === "band") {
            await db.runAsync(
              "UPDATE session_performances SET load_unknown = 1 WHERE exercise_id = ?",
              exercise.id,
            );
          }
        });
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
      close(() => onSaved(id));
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

    if (await isExerciseNameTaken(db, trimmed, exercise?.id)) {
      setNameTaken(true);
      return;
    }

    if (!firstLoadChange) {
      await write(trimmed);
      return;
    }

    // Choix définitif : on demande confirmation au moment d'enregistrer
    const weighted = load === "weight";
    const one = sessionCount === 1;
    // Lesté : le poids du corps, c'est +0 kg. Élastique : on ne sait pas
    // lequel servait, les séances passées sont mises de côté.
    const sessions = weighted
      ? one
        ? "Ta séance passée comptera comme faite à +0 kg."
        : `Tes ${sessionCount} séances passées compteront comme faites à +0 kg.`
      : one
        ? "Ta séance passée restera dans l'historique, mais sans compter pour tes records ni le graphique : on ne sait pas quel élastique tu utilisais."
        : `Tes ${sessionCount} séances passées resteront dans l'historique, mais sans compter pour tes records ni le graphique : on ne sait pas quel élastique tu utilisais.`;
    showDialog({
      title: weighted
        ? `Passer « ${trimmed} » en lesté ?`
        : `Passer « ${trimmed} » sur élastique ?`,
      message: `Cet exercice a déjà été réalisé. Ce choix est définitif : tu ne pourras plus revenir à « Poids du corps » ni passer à « ${
        weighted ? "Élastique" : "Lesté"
      } ». ${sessions}`,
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
    <>
      <View style={sheetStyles.titleBlock}>
        <Text style={sheetStyles.title} role="heading">
          {isEdit ? "Modifier l'exercice" : "Nouvel exercice"}
        </Text>
        {isEdit && !performed && (
          <View style={sheetStyles.note}>
            <Info
              size={14}
              strokeWidth={2}
              color={colors.textTertiary}
              style={sheetStyles.noteIcon}
            />
            <Text style={sheetStyles.noteText}>
              Jamais réalisé : tout reste modifiable.
            </Text>
          </View>
        )}
      </View>

      <View style={sheetStyles.field}>
        <Text style={sheetStyles.fieldLabel}>Nom</Text>
        <NeuTextInput
          containerStyle={sheetStyles.textField}
          style={sheetStyles.textInput}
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
          <Text style={sheetStyles.error}>Un exercice porte déjà ce nom.</Text>
        )}
      </View>

      {showMeasure && (
        <View style={sheetStyles.field}>
          <Text style={sheetStyles.fieldLabel}>Type de mesure</Text>
          <SegmentedControl
            options={MEASURE_OPTIONS}
            value={measure}
            onChange={setMeasure}
            accessibilityLabel="Type de mesure"
          />
        </View>
      )}

      {showLoad && (
        <View style={sheetStyles.field}>
          <Text style={sheetStyles.fieldLabel}>Type de charge</Text>
          <SegmentedControl
            options={LOAD_OPTIONS}
            value={load}
            onChange={setLoad}
            accessibilityLabel="Type de charge"
          />
          {firstLoadChange && (
            <View style={sheetStyles.note}>
              <TriangleAlert
                size={14}
                strokeWidth={2}
                color={colors.firstTime}
                style={sheetStyles.noteIcon}
              />
              <Text style={[sheetStyles.noteText, sheetStyles.warning]}>
                Possible une seule fois : une fois enregistrée, la charge ne
                pourra plus changer.
              </Text>
            </View>
          )}
        </View>
      )}

      <SheetActions
        label={isEdit ? "Enregistrer" : "Créer l'exercice"}
        onSave={handleSave}
        disabled={saving}
        onCancel={() => close()}
      />
    </>
  );
}

/** Bouton feu + lien « Annuler », en bas d'une feuille */
export function SheetActions({
  label,
  onSave,
  disabled,
  onCancel,
}: {
  label: string;
  onSave: () => void;
  disabled?: boolean;
  onCancel: () => void;
}) {
  return (
    <View style={sheetStyles.actions}>
      <FireButton
        label={label}
        onPress={onSave}
        disabled={disabled}
        style={sheetStyles.saveButton}
        labelStyle={sheetStyles.saveLabel}
      />
      <Pressable
        style={sheetStyles.cancel}
        onPress={onCancel}
        accessibilityRole="button"
      >
        <Text style={sheetStyles.cancelText}>Annuler</Text>
      </Pressable>
    </View>
  );
}

/** Styles communs aux feuilles (exercice, élastique) */
export const sheetStyles = StyleSheet.create({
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
  textField: {
    height: 56,
    paddingHorizontal: 18,
    borderRadius: 18,
    justifyContent: "center",
  },
  textInput: { ...body(600), fontSize: 17 },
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
