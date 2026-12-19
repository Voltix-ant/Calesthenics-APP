import { Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { ArchiveRestore, Search, Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { isExerciseNameTaken } from "@/components/exercise-sheet";
import { useDialog } from "@/components/ui/dialog";
import { Neu } from "@/components/ui/neu";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { body, colors, display, pressed } from "@/constants/theme";
import { exerciseSearchKey } from "@/types/exercise";
import {
  deleteArchived,
  loadArchived,
  restoreArchived,
  workoutsUsingExercise,
  type ArchivedItem,
  type ArchiveKind,
} from "@/utils/archives";
import { formatShortDate } from "@/utils/format-date";

// Liste des entrainements ou des exercices archivés (inventaire §12), ouverte
// depuis la section Archives des Paramètres. Une page à part : la liste peut
// être longue. « Restaurer » remet l'élément dans ses listes tout de suite,
// sans confirmation (rien n'est effacé, on peut l'archiver de nouveau).
// « Supprimer » l'efface pour de bon avec ses séances, après confirmation.

/** Au-delà, une recherche apparaît au-dessus de la liste */
const SEARCH_THRESHOLD = 8;
/** Entrainements nommés au plus dans le message « encore utilisé » */
const MAX_LISTED_WORKOUTS = 4;

const TEXTS: Record<
  ArchiveKind,
  { title: string; empty: string; hint: string; searchLabel: string }
> = {
  workouts: {
    title: "Entrainements archivés",
    empty: "Aucun entrainement archivé.",
    hint: "Un entrainement restauré revient dans Mes entrainements, avec tout son historique.",
    searchLabel: "Rechercher un entrainement",
  },
  exercises: {
    title: "Exercices archivés",
    empty: "Aucun exercice archivé.",
    hint: "Un exercice restauré revient dans l'onglet Exercices et peut de nouveau être ajouté à un workout.",
    searchLabel: "Rechercher un exercice",
  },
};

const plural = (count: number, word: string) =>
  `${count} ${word}${count > 1 ? "s" : ""}`;

/** « 12 séances · dernière le 18 nov. 2026 » */
function describe(item: ArchivedItem) {
  if (item.lastPerformedAt === null) return "Jamais réalisé";
  return `${plural(item.sessionCount, "séance")} · dernière le ${formatShortDate(item.lastPerformedAt)}`;
}

export function ArchivedList({ kind }: { kind: ArchiveKind }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const showDialog = useDialog();
  const reducedMotion = useReducedMotion();
  const texts = TEXTS[kind];

  // null : pas encore lu
  const [items, setItems] = useState<ArchivedItem[] | null>(null);
  const [search, setSearch] = useState("");
  // Élément en cours de restauration ou de suppression : les boutons sont
  // bloqués pendant ce temps
  const [busyId, setBusyId] = useState<number | null>(null);

  const removeFromList = (id: number) =>
    setItems((current) =>
      current ? current.filter((other) => other.id !== id) : current,
    );

  useEffect(() => {
    loadArchived(db, kind).then(setItems);
  }, [db, kind]);

  const restore = async (item: ArchivedItem) => {
    if (busyId !== null) return;
    setBusyId(item.id);
    try {
      // Deux exercices actifs ne peuvent pas porter le même nom (un « Dips »
      // neuf a pu être créé après l'archivage de l'ancien)
      if (
        kind === "exercises" &&
        (await isExerciseNameTaken(db, item.name, item.id))
      ) {
        showDialog({
          title: `« ${item.name} » existe déjà`,
          message:
            "Un autre exercice porte déjà ce nom. Renomme-le depuis l'onglet Exercices, puis reviens restaurer celui-ci.",
        });
        return;
      }
      await restoreArchived(db, kind, item.id);
      removeFromList(item.id);
    } catch (error) {
      console.warn("Restauration impossible :", error);
      showDialog({
        title: "Restauration impossible",
        message: "Une erreur est survenue. Réessaie.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async (item: ArchivedItem) => {
    if (busyId !== null) return;
    // Un exercice encore présent dans un entrainement ne peut pas être
    // supprimé : l'entrainement perdrait un bloc, et il ne se modifie pas
    if (kind === "exercises") {
      setBusyId(item.id);
      let workouts: string[];
      try {
        workouts = await workoutsUsingExercise(db, item.id);
      } catch (error) {
        console.warn("Vérification impossible :", error);
        workouts = [];
      } finally {
        setBusyId(null);
      }
      if (workouts.length > 0) {
        const listed = workouts
          .slice(0, MAX_LISTED_WORKOUTS)
          .map((name) => `« ${name} »`)
          .join(", ");
        const others = workouts.length - MAX_LISTED_WORKOUTS;
        const several = workouts.length > 1;
        showDialog({
          title: `Impossible de supprimer « ${item.name} »`,
          message:
            `Il fait partie de ${several ? "ces entrainements" : "cet entrainement"} : ${listed}` +
            (others > 0 ? ` et ${plural(others, "autre")}` : "") +
            `.\n\nSupprime d'abord ${several ? "ces entrainements" : "cet entrainement"}. Un entrainement déjà réalisé s'archive depuis sa page, puis se supprime ici, dans Entrainements archivés.`,
        });
        return;
      }
    }

    const history =
      item.sessionCount > 0
        ? `Son historique (${plural(item.sessionCount, "séance")}) sera effacé, records et calendrier du Profil compris. `
        : "";
    showDialog({
      title: `Supprimer « ${item.name} » ?`,
      message: `${history}Cette action est irréversible.`,
      buttons: [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => remove(item),
        },
      ],
    });
  };

  const remove = async (item: ArchivedItem) => {
    if (busyId !== null) return;
    setBusyId(item.id);
    try {
      await deleteArchived(db, kind, item.id);
      removeFromList(item.id);
    } catch (error) {
      console.warn("Suppression impossible :", error);
      showDialog({
        title: "Suppression impossible",
        message: "Une erreur est survenue. Rien n'a été supprimé.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const showSearch = items !== null && items.length > SEARCH_THRESHOLD;
  // Recherche sans tenir compte des majuscules ni des accents
  const query = showSearch ? exerciseSearchKey(search) : "";
  const visibleItems =
    query === ""
      ? (items ?? [])
      : (items ?? []).filter((item) =>
          exerciseSearchKey(item.name).includes(query),
        );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title={texts.title} />

      {items !== null && (
        <>
          {showSearch && (
            <NeuTextInput
              containerStyle={styles.searchField}
              style={styles.searchInput}
              placeholder="Rechercher..."
              value={search}
              onChangeText={setSearch}
              accessibilityLabel={texts.searchLabel}
              leading={
                <Search size={20} strokeWidth={2} color={colors.textTertiary} />
              }
            />
          )}

          <Animated.FlatList
            style={styles.list}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: 36 + insets.bottom },
            ]}
            data={visibleItems}
            keyExtractor={(item) => item.id.toString()}
            keyboardShouldPersistTaps="handled"
            // Les lignes du dessous remontent en douceur quand une carte part
            itemLayoutAnimation={reducedMotion ? undefined : LinearTransition}
            ListHeaderComponent={
              items.length > 0 ? (
                <Text style={styles.hint}>{texts.hint}</Text>
              ) : undefined
            }
            renderItem={({ item }) => (
              <Animated.View
                exiting={reducedMotion ? undefined : FadeOut.duration(200)}
              >
                <Neu variant="up" surface="card" style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowName}>{item.name}</Text>
                    <Text style={styles.rowMeta}>{describe(item)}</Text>
                  </View>
                  <View
                    style={[
                      styles.actions,
                      busyId === item.id && styles.disabled,
                    ]}
                  >
                    <Neu
                      variant="up-sm"
                      style={styles.action}
                      pressedStyle={pressed}
                      onPress={() => restore(item)}
                      disabled={busyId !== null}
                      accessibilityRole="button"
                      accessibilityLabel={`Restaurer ${item.name}`}
                    >
                      <ArchiveRestore
                        size={17}
                        strokeWidth={2}
                        color={colors.fireMid}
                      />
                      <Text style={styles.actionText}>Restaurer</Text>
                    </Neu>
                    <Neu
                      variant="up-sm"
                      style={styles.action}
                      pressedStyle={pressed}
                      onPress={() => confirmDelete(item)}
                      disabled={busyId !== null}
                      accessibilityRole="button"
                      accessibilityLabel={`Supprimer définitivement ${item.name}`}
                    >
                      <Trash2
                        size={17}
                        strokeWidth={2}
                        color={colors.destructive}
                      />
                      <Text style={[styles.actionText, styles.destructive]}>
                        Supprimer
                      </Text>
                    </Neu>
                  </View>
                </Neu>
              </Animated.View>
            )}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {items.length === 0
                  ? texts.empty
                  : `Aucun résultat pour « ${search.trim()} ».`}
              </Text>
            }
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  searchField: {
    marginTop: 4,
    marginBottom: 6,
    marginHorizontal: 24,
    height: 52,
    borderRadius: 18,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  searchInput: { ...body(500), fontSize: 16 },
  list: { flex: 1 },
  listContent: { paddingTop: 8, paddingHorizontal: 24, gap: 14 },
  hint: {
    ...body(400),
    fontSize: 13,
    lineHeight: 19,
    color: colors.textTertiary,
    paddingHorizontal: 4,
  },
  row: {
    paddingTop: 15,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderRadius: 22,
    gap: 14,
  },
  rowText: { gap: 6, paddingHorizontal: 4 },
  rowName: { ...display(700), fontSize: 17 },
  rowMeta: { ...body(500), fontSize: 13, color: colors.textTertiary },
  actions: { flexDirection: "row", gap: 12 },
  action: {
    flex: 1,
    height: 42,
    borderRadius: 13,
    paddingHorizontal: 12,
    backgroundImage: "linear-gradient(145deg, #2A2624, #1F1C1A)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionText: { ...body(600), fontSize: 14 },
  destructive: { color: colors.destructive },
  disabled: { opacity: 0.5 },
  empty: {
    ...body(400),
    fontSize: 16,
    lineHeight: 24,
    color: colors.textSecondary,
    textAlign: "center",
    paddingTop: 24,
  },
});
