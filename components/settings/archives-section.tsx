import { useFocusEffect, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  BicepsFlexed,
  ChevronRight,
  Dumbbell,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Neu } from "@/components/ui/neu";
import { body, colors, display, gradients, pressed } from "@/constants/theme";
import { countArchived } from "@/utils/archives";

// Section « Archives » des Paramètres (inventaire §12) : un lien vers chaque
// liste d'éléments archivés, qui peut être longue, d'où une page à part.

export function ArchivesSection() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [counts, setCounts] = useState<{
    workouts: number;
    exercises: number;
  } | null>(null);

  // Recompté au retour d'une liste, où des éléments ont pu être restaurés.
  // Pas de useCallback : le React Compiler mémoïse déjà cette fonction.
  useFocusEffect(() => {
    countArchived(db).then(setCounts);
  });

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} role="heading">
        Archives
      </Text>

      <Neu variant="up" style={styles.card}>
        <ArchiveLink
          icon={Dumbbell}
          label="Entrainements archivés"
          count={counts?.workouts}
          onPress={() => router.push("/archives/workouts")}
        />
        <ArchiveLink
          icon={BicepsFlexed}
          label="Exercices archivés"
          count={counts?.exercises}
          onPress={() => router.push("/archives/exercises")}
        />
        <Text style={styles.hint}>
          Un élément archivé n'est plus dans tes listes, mais ses séances et ses
          records sont gardés. Restaure-le pour le retrouver.
        </Text>
      </Neu>
    </View>
  );
}

function ArchiveLink({
  icon: Icon,
  label,
  count,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  /** undefined tant que le compte n'est pas lu */
  count: number | undefined;
  onPress: () => void;
}) {
  return (
    <Neu
      variant="up-sm"
      style={styles.link}
      pressedStyle={pressed}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label} : ${count}`}
    >
      <Icon size={19} strokeWidth={2} color={colors.text} />
      <Text style={styles.linkText}>{label}</Text>
      {count !== undefined && (
        <Text style={[styles.count, count === 0 && styles.countZero]}>
          {count}
        </Text>
      )}
      <ChevronRight size={18} strokeWidth={2} color={colors.textTertiary} />
    </Neu>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  sectionTitle: { ...display(700), fontSize: 18, paddingHorizontal: 4 },
  card: {
    borderRadius: 24,
    backgroundImage: gradients.card,
    padding: 18,
    gap: 14,
  },
  link: {
    height: 48,
    borderRadius: 14,
    paddingLeft: 16,
    paddingRight: 12,
    backgroundImage: "linear-gradient(145deg, #2A2624, #1F1C1A)",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  linkText: { ...body(600), fontSize: 15, flex: 1 },
  count: {
    ...display(700),
    fontSize: 15,
    color: colors.fireMid,
    fontVariant: ["tabular-nums"],
  },
  countZero: { color: colors.textTertiary },
  hint: { ...body(400), fontSize: 13, color: colors.textTertiary },
});
