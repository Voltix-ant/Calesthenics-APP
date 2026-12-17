import { useFocusEffect, useRouter } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/js-tabs";
import { useSQLiteContext } from "expo-sqlite";
import { BicepsFlexed, ChevronRight, Plus, Search } from "lucide-react-native";
import { useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ExerciseSheet } from "@/components/exercise-sheet";
import { Chip } from "@/components/ui/chip";
import { FireButton } from "@/components/ui/fire-button";
import { FireGradientDef } from "@/components/ui/fire-gradient-def";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { RiseOnTab } from "@/components/ui/rise-on-tab";
import { STAGGER_COUNT, STAGGER_MS } from "@/constants/animations";
import { body, colors, display, em, screenTop } from "@/constants/theme";
import {
  compareExerciseNames,
  exerciseSearchKey,
  LOAD_LABELS,
  MEASURE_LABELS,
  type Exercise,
} from "@/types/exercise";

export default function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useSQLiteContext();
  const tabBarHeight = useBottomTabBarHeight();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  // Évite d'afficher l'état vide le temps de la première lecture
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  const loadExercises = async () => {
    const rows = await db.getAllAsync<Exercise>(
      // Les exercices archivés ne sont plus affichés
      "SELECT id, name, type, load_type FROM exercises WHERE archived = 0",
    );
    // Tri alphabétique en français (accents et majuscules bien placés),
    // ce que l'ORDER BY de SQLite ne sait pas faire
    rows.sort(compareExerciseNames);
    setExercises(rows);
    setLoaded(true);
  };

  // Recharge la liste à chaque retour sur l'onglet.
  // Pas de useCallback : le React Compiler mémoïse déjà cette fonction.
  useFocusEffect(() => {
    loadExercises();
  });

  // Recherche sans tenir compte des majuscules ni des accents
  const query = exerciseSearchKey(search);
  const visibleExercises =
    query === ""
      ? exercises
      : exercises.filter((exercise) =>
          exerciseSearchKey(exercise.name).includes(query),
        );
  const libraryEmpty = loaded && exercises.length === 0;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: screenTop(56, insets.top) }]}>
        <Text style={styles.title} role="heading">
          Mes{" "}
        </Text>
        <GradientText style={styles.title}>exercices</GradientText>
      </View>

      {libraryEmpty ? (
        <EmptyLibrary />
      ) : (
        <>
          <NeuTextInput
            containerStyle={styles.searchField}
            style={styles.searchInput}
            placeholder="Rechercher un exercice..."
            value={search}
            onChangeText={setSearch}
            accessibilityLabel="Rechercher un exercice"
            leading={
              <Search size={20} strokeWidth={2} color={colors.textTertiary} />
            }
          />

          <View style={styles.listArea}>
            <FlatList
              style={styles.list}
              contentContainerStyle={styles.listContent}
              data={visibleExercises}
              keyExtractor={(item) => item.id.toString()}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item, index }) => (
                // Cascade rejouée à chaque retour sur l'onglet (6 premiers)
                <RiseOnTab
                  delay={index * STAGGER_MS}
                  enabled={index < STAGGER_COUNT}
                >
                  <ExerciseRow
                    exercise={item}
                    onPress={() =>
                      router.push({
                        pathname: "/exercise/[id]",
                        params: { id: item.id.toString() },
                      })
                    }
                  />
                </RiseOnTab>
              )}
              ListEmptyComponent={
                loaded ? (
                  <Text style={styles.noResult}>
                    Aucun exercice ne correspond à « {search.trim()} ».
                  </Text>
                ) : undefined
              }
            />
            {/* Fondus en haut et en bas de la liste : les cartes s'effacent
                au lieu d'être coupées net contre la barre de recherche */}
            <View pointerEvents="none" style={styles.fadeTop} />
            <View pointerEvents="none" style={styles.fade} />
          </View>
        </>
      )}

      <View style={[styles.footer, { paddingBottom: 10 + tabBarHeight }]}>
        <FireButton
          label="Nouvel exercice"
          icon={<Plus size={20} strokeWidth={2} color={colors.onFire} />}
          onPress={() => setCreating(true)}
        />
      </View>

      <ExerciseSheet
        visible={creating}
        onClose={() => setCreating(false)}
        onSaved={() => {
          setCreating(false);
          loadExercises();
        }}
      />
    </View>
  );
}

function ExerciseRow({
  exercise,
  onPress,
}: {
  exercise: Exercise;
  onPress: () => void;
}) {
  return (
    <Neu variant="up" surface="card" style={styles.row} onPress={onPress}>
      <View style={styles.rowText}>
        <Text style={styles.rowName}>{exercise.name}</Text>
        <View style={styles.meta}>
          <Text style={styles.metaText}>{MEASURE_LABELS[exercise.type]}</Text>
          {exercise.load_type !== "none" && (
            <Chip style={styles.badge}>
              <Text style={styles.badgeText}>
                {LOAD_LABELS[exercise.load_type]}
              </Text>
            </Chip>
          )}
        </View>
      </View>
      <ChevronRight size={18} strokeWidth={2} color={colors.textTertiary} />
    </Neu>
  );
}

function EmptyLibrary() {
  return (
    <RiseOnTab style={styles.empty}>
      <Neu variant="up" style={styles.medallion}>
        <Neu variant="in" style={styles.medallionInner}>
          <BicepsFlexed size={40} strokeWidth={1.75} color="url(#empty-fire)">
            <FireGradientDef id="empty-fire" />
          </BicepsFlexed>
        </Neu>
      </Neu>
      <View style={styles.emptyTexts}>
        <Text style={styles.emptyTitle}>Aucun exercice pour l'instant.</Text>
        <Text style={styles.emptyText}>
          Crée ton premier exercice ici, ou ajoute-le directement en
          construisant un workout.
        </Text>
      </View>
    </RiseOnTab>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 4,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  title: {
    ...display(700),
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: em(-0.01, 30),
  },
  searchField: {
    marginTop: 18,
    marginHorizontal: 24,
    height: 52,
    borderRadius: 18,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  searchInput: { ...body(500), fontSize: 16 },
  // Écart sous la barre de recherche : la liste qui défile ne vient pas
  // se coller contre elle (22 dp au repos, comme la maquette)
  listArea: { flex: 1, marginTop: 10 },
  list: { flex: 1 },
  listContent: {
    paddingTop: 12,
    paddingHorizontal: 24,
    paddingBottom: 12,
    gap: 14,
  },
  // Équivalent du mask-image de la maquette : le fond est uni, un dégradé
  // vers la couleur du fond donne le même rendu
  fadeTop: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 16,
    backgroundImage: `linear-gradient(to top, rgba(35,32,30,0), ${colors.background})`,
  },
  fade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 48,
    backgroundImage: `linear-gradient(to bottom, rgba(35,32,30,0), ${colors.background})`,
  },
  row: {
    minHeight: 74,
    paddingVertical: 13,
    paddingLeft: 20,
    paddingRight: 12,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowText: { flex: 1, minWidth: 0, gap: 6 },
  rowName: { ...display(700), fontSize: 17 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaText: { ...body(500), fontSize: 13, color: colors.textTertiary },
  badge: { height: 22, paddingHorizontal: 9 },
  badgeText: { ...body(600), fontSize: 12, color: colors.firstTime },
  noResult: {
    ...body(400),
    fontSize: 16,
    lineHeight: 24,
    color: colors.textSecondary,
    textAlign: "center",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    paddingHorizontal: 40,
    paddingBottom: 40,
  },
  medallion: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundImage: "linear-gradient(145deg, #282422, #1E1B19)",
    alignItems: "center",
    justifyContent: "center",
  },
  medallionInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTexts: { gap: 8 },
  emptyTitle: { ...display(700), fontSize: 19, textAlign: "center" },
  emptyText: {
    ...body(400),
    fontSize: 15,
    lineHeight: 15 * 1.5,
    color: colors.textSecondary,
    textAlign: "center",
  },
  footer: { paddingTop: 8, paddingHorizontal: 24 },
});
