import {
  isExerciseNameTaken,
  LOAD_OPTIONS,
  MEASURE_OPTIONS,
} from "@/components/exercise-sheet";
import { KeyboardAvoidingContainer } from "@/components/keyboard-avoiding-container";
import { Chip } from "@/components/ui/chip";
import { FireButton } from "@/components/ui/fire-button";
import { Neu } from "@/components/ui/neu";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { body, colors, screenTop, shadows } from "@/constants/theme";
import {
  compareExerciseNames,
  exerciseSearchKey,
  LOAD_LABELS,
  type Exercise,
  type LoadType,
  type MeasureType,
} from "@/types/exercise";
import { useSQLiteContext } from "expo-sqlite";
import { Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type ExerciseRow = Exercise;

type PickerProps = {
  onClose: () => void;
  onSelectExercise: (exercise: ExerciseRow) => void;
};

// La modale elle-même : n'affiche son contenu que lorsqu'elle est visible.
// Quand elle se ferme, <ExercisePickerContent> est démonté et son state est
// détruit : à la prochaine ouverture, la recherche repart donc de zéro,
// sans avoir besoin d'un effet pour la "réinitialiser".
export function ExercisePickerModal({
  visible,
  onClose,
  onSelectExercise,
}: PickerProps & { visible: boolean }) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      backdropColor="#121010"
      // Le fond de la modale passe aussi sous les barres système
      statusBarTranslucent
      navigationBarTranslucent
    >
      {visible && (
        <ExercisePickerContent
          onClose={onClose}
          onSelectExercise={onSelectExercise}
        />
      )}
    </Modal>
  );
}

function ExercisePickerContent({ onClose, onSelectExercise }: PickerProps) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState("");
  // Toute la bibliothèque, lue une fois à l'ouverture : la recherche se fait
  // ensuite en JS. Le LIKE de SQLite ne sait pas ignorer les accents (ni les
  // majuscules accentuées), et son tri place « É » après « Z ».
  const [library, setLibrary] = useState<ExerciseRow[]>([]);
  const [newExerciseType, setNewExerciseType] = useState<MeasureType>("reps");
  const [newLoadType, setNewLoadType] = useState<LoadType>("none");
  const [nameTaken, setNameTaken] = useState(false);
  // Le champ de recherche a un liseré orange quand il est actif
  const [searchFocused, setSearchFocused] = useState(false);

  useEffect(() => {
    db.getAllAsync<ExerciseRow>(
      "SELECT id, name, type, load_type FROM exercises",
    ).then((rows) => setLibrary(rows.sort(compareExerciseNames)));
  }, [db]);

  const query = exerciseSearchKey(searchText);
  const searchResults = library
    .filter((exercise) => exerciseSearchKey(exercise.name).includes(query))
    .slice(0, 20);

  const handleCreateExercise = async () => {
    const trimmed = searchText.trim();
    if (trimmed === "") return;
    if (await isExerciseNameTaken(db, trimmed)) {
      setNameTaken(true);
      return;
    }

    const result = await db.runAsync(
      "INSERT INTO exercises (name, type, load_type) VALUES (?, ?, ?)",
      trimmed,
      newExerciseType,
      newLoadType,
    );

    onSelectExercise({
      id: result.lastInsertRowId,
      name: trimmed,
      type: newExerciseType,
      load_type: newLoadType,
    });
  };

  const trimmed = searchText.trim();

  return (
    <KeyboardAvoidingContainer
      style={[
        styles.backdrop,
        {
          paddingTop: screenTop(40, insets.top),
          paddingBottom: insets.bottom + 14,
        },
      ]}
    >
      <View
        style={styles.dialog}
        role="dialog"
        accessibilityLabel="Sélection d'exercice"
      >
        <NeuTextInput
          containerStyle={[
            styles.searchField,
            searchFocused && styles.searchFieldFocused,
          ]}
          style={styles.searchInput}
          placeholder="Rechercher un exercice..."
          value={searchText}
          onChangeText={(text) => {
            setSearchText(text);
            setNameTaken(false);
          }}
          // Le texte saisi sert aussi de nom à l'exercice créé : on le borne
          maxLength={60}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          autoFocus
          accessibilityLabel="Rechercher un exercice"
          leading={<Search size={20} strokeWidth={2} color={colors.fireMid} />}
        />

        {searchResults.length > 0 && (
          <ScrollView
            style={styles.results}
            contentContainerStyle={styles.resultsContent}
            keyboardShouldPersistTaps="handled"
          >
            {searchResults.map((exercise) => (
              <Neu
                key={exercise.id}
                variant="up-sm"
                surface="card"
                style={styles.resultItem}
                onPress={() => onSelectExercise(exercise)}
              >
                <Text style={styles.resultName}>{exercise.name}</Text>
                <View style={styles.chips}>
                  {exercise.load_type !== "none" && (
                    <Chip style={styles.typeChip}>
                      <Text style={[styles.typeChipText, styles.loadChipText]}>
                        {LOAD_LABELS[exercise.load_type]}
                      </Text>
                    </Chip>
                  )}
                  <Chip style={styles.typeChip}>
                    <Text
                      style={[
                        styles.typeChipText,
                        exercise.type === "time" && styles.typeChipTime,
                      ]}
                    >
                      {exercise.type === "reps" ? "Répétitions" : "Temps"}
                    </Text>
                  </Chip>
                </View>
              </Neu>
            ))}
          </ScrollView>
        )}

        {trimmed !== "" && (
          <Neu variant="in" style={styles.createSection}>
            <Text style={styles.createText}>
              Aucun résultat ? Créer{" "}
              <Text style={styles.createName}>“{trimmed}”</Text>
            </Text>
            <SegmentedControl
              options={MEASURE_OPTIONS}
              value={newExerciseType}
              onChange={setNewExerciseType}
              accessibilityLabel="Type de mesure"
            />
            <SegmentedControl
              options={LOAD_OPTIONS}
              value={newLoadType}
              onChange={setNewLoadType}
              accessibilityLabel="Type de charge"
            />
            {nameTaken && (
              <Text style={styles.error}>Un exercice porte déjà ce nom.</Text>
            )}
            <FireButton
              label="Créer et ajouter"
              onPress={handleCreateExercise}
              style={styles.createButton}
            />
          </Neu>
        )}

        <Pressable
          style={styles.cancel}
          onPress={onClose}
          accessibilityRole="button"
        >
          <Text style={styles.cancelText}>Annuler</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingContainer>
  );
}

const styles = StyleSheet.create({
  backdrop: { paddingHorizontal: 14 },
  dialog: {
    // La boîte prend la hauteur de son contenu, sans dépasser l'espace
    // disponible (la liste défile alors).
    flexShrink: 1,
    borderRadius: 30,
    backgroundColor: colors.background,
    boxShadow:
      "0 24px 60px rgba(0,0,0,0.7), inset 1px 1px 0 rgba(255,236,220,0.05)",
    paddingTop: 20,
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 16,
  },
  searchField: {
    height: 56,
    borderRadius: 18,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  searchFieldFocused: {
    boxShadow: `${shadows.in}, 0 0 0 1.5px rgba(255,150,50,0.55)`,
  },
  searchInput: { ...body(600), fontSize: 17 },
  // Une liste qui défile coupe ce qui dépasse de ses bords : on l'élargit
  // (marges négatives) et on compense par un padding, pour laisser la place
  // aux ombres des lignes. L'espacement visible reste celui de la maquette.
  results: {
    flexGrow: 0,
    flexShrink: 1,
    marginHorizontal: -18,
    marginVertical: -12,
  },
  resultsContent: { gap: 10, paddingHorizontal: 18, paddingVertical: 12 },
  resultItem: {
    minHeight: 56,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  resultName: { ...body(600), fontSize: 16, flexShrink: 1 },
  chips: { flexDirection: "row", gap: 6 },
  typeChip: { height: 28, paddingHorizontal: 10 },
  typeChipText: { ...body(600), fontSize: 13, color: colors.textSecondary },
  typeChipTime: { color: colors.tabActive },
  loadChipText: { color: colors.firstTime },
  createSection: { borderRadius: 22, padding: 16, gap: 14 },
  createText: { ...body(400), fontSize: 15, color: colors.textSecondary },
  createName: { ...body(600), color: colors.text },
  error: { ...body(500), fontSize: 13, color: colors.destructive },
  createButton: { height: 54, borderRadius: 17, boxShadow: shadows.glow },
  cancel: {
    alignSelf: "center",
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  cancelText: { ...body(600), fontSize: 15, color: colors.textSecondary },
});
