import { useRouter } from "expo-router";
import { Trophy } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useBands } from "@/components/bands-provider";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { body, colors, display, gradients, shadows } from "@/constants/theme";
import type { HistoryPerf } from "@/utils/exercise-history";
import {
  formatDayMonth,
  formatShortDate,
  parseSqliteDate,
} from "@/utils/format-date";
import { formatLoadCompact, type Band } from "@/utils/load";
import type { BeatenRecord, RecordKind } from "@/utils/recent-records";

// Carte « Derniers records » du Profil (maquettes Profil et Profil-vide) :
// les 3 derniers records battus. Un appui ouvre la page de l'exercice.

/** Records affichés */
const SHOWN = 3;

const KIND_LABELS: Record<RecordKind, string> = {
  charge: "Charge max",
  volume: "Volume max",
  record: "Record",
};

/** « +32 kg × 3 » pour la charge, « 42 reps » sinon */
function formatPerf(
  record: BeatenRecord,
  perf: HistoryPerf,
  bandById: (bandId: number) => Band | undefined,
) {
  const unit = record.exerciseType === "reps" ? "reps" : "sec";
  if (record.kind !== "charge") return `${perf.value} ${unit}`;
  const load = formatLoadCompact(record.loadType, perf.load, bandById);
  const suffix = record.exerciseType === "time" ? " sec" : "";
  return `${load} × ${perf.value}${suffix}`;
}

/** « 18 déc. », avec l'année si ce n'est pas celle en cours */
function formatRecordDate(value: string) {
  return parseSqliteDate(value).getFullYear() === new Date().getFullYear()
    ? formatDayMonth(value)
    : formatShortDate(value);
}

export function RecentRecords({ records }: { records: BeatenRecord[] }) {
  const router = useRouter();
  const { bandById } = useBands();
  const shown = records.slice(0, SHOWN);

  return (
    <Neu variant="up" style={styles.card}>
      <Text style={styles.title} role="heading">
        Derniers records
      </Text>

      {shown.length === 0 ? (
        <View style={styles.empty}>
          <Trophy size={26} strokeWidth={2} color="#5A534E" />
          <Text style={styles.emptyTitle}>
            Aucun record battu pour l'instant.
          </Text>
          <Text style={styles.emptyText}>
            Dès que tu dépasses une de tes meilleures perfs, elle s'affiche ici.
          </Text>
        </View>
      ) : (
        <View>
          {shown.map((record, index) => {
            const value = formatPerf(record, record.perf, bandById);
            const previous = formatPerf(record, record.previous, bandById);
            const meta = `${KIND_LABELS[record.kind]} · ${formatRecordDate(record.perf.performedAt)}`;
            return (
              <Pressable
                key={`${record.exerciseId}-${record.kind}-${record.perf.sessionId}`}
                style={({ pressed }) => [
                  styles.row,
                  index > 0 && styles.separator,
                  pressed && styles.rowPressed,
                ]}
                onPress={() =>
                  router.push({
                    pathname: "/exercise/[id]",
                    params: { id: record.exerciseId.toString() },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`${record.exerciseName}, ${meta}, ${value}, avant ${previous}`}
              >
                <View style={styles.icon}>
                  <Trophy size={18} strokeWidth={2} color={colors.tabActive} />
                </View>
                <View style={styles.text}>
                  <Text style={styles.name} numberOfLines={1}>
                    {record.exerciseName}
                  </Text>
                  <Text style={styles.meta}>{meta}</Text>
                </View>
                <View style={styles.values}>
                  <GradientText style={styles.value} numberOfLines={1}>
                    {value}
                  </GradientText>
                  <Text style={styles.previous}>
                    avant <Text style={styles.previousValue}>{previous}</Text>
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Neu>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: "stretch",
    borderRadius: 24,
    backgroundImage: gradients.card,
    paddingTop: 18,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 8,
  },
  title: { ...display(700), fontSize: 18, paddingHorizontal: 2 },
  row: {
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  separator: { borderTopWidth: 1, borderTopColor: "rgba(255,236,220,0.06)" },
  rowPressed: { opacity: 0.6 },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    boxShadow: shadows.inSm,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, minWidth: 0, gap: 3 },
  name: { ...body(600), fontSize: 16 },
  meta: { ...body(400), fontSize: 13, color: colors.textTertiary },
  values: { alignItems: "flex-end", gap: 3 },
  value: { ...display(700), fontSize: 17, lineHeight: 19 },
  previous: { ...body(400), fontSize: 12, color: colors.textTertiary },
  previousValue: { ...display(500) },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingTop: 14,
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  emptyTitle: {
    ...body(600),
    fontSize: 15,
    marginTop: 4,
    textAlign: "center",
  },
  emptyText: {
    ...body(400),
    fontSize: 13,
    lineHeight: 18,
    color: colors.textTertiary,
    textAlign: "center",
  },
});
