import { Dumbbell, Target, Trophy } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { useBands } from "@/components/bands-provider";
import { Chip } from "@/components/ui/chip";
import { FireGradientDef } from "@/components/ui/fire-gradient-def";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { body, colors, display, em } from "@/constants/theme";
import type { Exercise } from "@/types/exercise";
import type { HistoryPerf } from "@/utils/exercise-history";
import { formatShortDate } from "@/utils/format-date";
import { formatLoad, formatLoadCompact } from "@/utils/load";

// Records d'un exercice (inventaire §9) : Charge max + Volume max côte à
// côte pour un exercice chargé, une seule carte « Record » sinon.

export function RecordCards({
  exercise,
  chargeMax,
  volumeMax,
}: {
  exercise: Exercise;
  chargeMax: HistoryPerf | null;
  volumeMax: HistoryPerf | null;
}) {
  const { bandById } = useBands();
  const unit = exercise.type === "reps" ? "reps" : "sec";

  if (exercise.load_type === "none") {
    return (
      <Neu
        variant="up"
        surface="card"
        style={[styles.card, styles.wideCard]}
        accessibilityLabel={
          volumeMax ? `Record : ${volumeMax.value} ${unit}` : "Pas encore de record"
        }
      >
        <View style={styles.column}>
          <CardLabel label="Record" active={volumeMax !== null} />
          {volumeMax ? (
            <GradientText style={styles.wideValue}>
              {`${volumeMax.value} ${unit}`}
            </GradientText>
          ) : (
            <Text style={[styles.wideValue, styles.empty]}>—</Text>
          )}
        </View>
        <View style={[styles.column, styles.right]}>
          {volumeMax ? (
            <>
              <Text style={styles.meta}>
                {formatShortDate(volumeMax.performedAt)}
              </Text>
              <Origin perf={volumeMax} />
            </>
          ) : (
            <Text style={styles.meta}>Pas encore de record</Text>
          )}
        </View>
      </Neu>
    );
  }

  const timeSuffix = exercise.type === "time" ? " sec" : "";
  const bandName =
    exercise.load_type === "band" && chargeMax?.load.bandId != null
      ? bandById(chargeMax.load.bandId)?.name
      : undefined;

  return (
    <View style={styles.grid}>
      <Neu variant="up" surface="card" style={[styles.card, styles.halfCard]}>
        <CardLabel label="Charge max" active={chargeMax !== null} />
        {chargeMax ? (
          <>
            <View style={styles.valueRow}>
              <GradientText style={styles.value}>
                {formatLoadCompact(exercise.load_type, chargeMax.load, bandById)}
              </GradientText>
              <Text style={styles.valueSuffix}>
                × {chargeMax.value}
                {timeSuffix}
              </Text>
            </View>
            <Text style={styles.meta}>
              {bandName && <Text style={styles.metaStrong}>{bandName} · </Text>}
              {formatShortDate(chargeMax.performedAt)}
            </Text>
            <Origin perf={chargeMax} />
          </>
        ) : (
          <NoRecord />
        )}
      </Neu>

      <Neu variant="up" surface="card" style={[styles.card, styles.halfCard]}>
        <CardLabel label="Volume max" active={volumeMax !== null} />
        {volumeMax ? (
          <>
            <GradientText style={styles.value}>
              {`${volumeMax.value} ${unit}`}
            </GradientText>
            <Text style={styles.meta}>
              <Text style={styles.metaStrong}>
                {formatLoad(exercise.load_type, volumeMax.load, bandById)}
              </Text>
              {` · ${formatShortDate(volumeMax.performedAt)}`}
            </Text>
            <Origin perf={volumeMax} />
          </>
        ) : (
          <NoRecord />
        )}
      </Neu>
    </View>
  );
}

// Libellé de carte avec son trophée (au trait en dégradé s'il y a un record)
function CardLabel({ label, active }: { label: string; active: boolean }) {
  // Un id SVG ne doit pas contenir d'espace
  const gradientId = `record-${label.replace(/\W/g, "")}`;
  return (
    <View style={styles.label}>
      {active ? (
        <Trophy size={14} strokeWidth={2} color={`url(#${gradientId})`}>
          <FireGradientDef id={gradientId} />
        </Trophy>
      ) : (
        <Trophy size={14} strokeWidth={2} color={colors.textTertiary} />
      )}
      <Text style={styles.labelText}>{label}</Text>
    </View>
  );
}

function NoRecord() {
  return (
    <>
      <Text style={[styles.value, styles.empty]}>—</Text>
      <Text style={styles.meta}>Pas encore de record</Text>
    </>
  );
}

// Origine du record : le workout (haltère) ou « Tentative » (cible)
function Origin({ perf }: { perf: HistoryPerf }) {
  const Icon = perf.isAttempt ? Target : Dumbbell;
  return (
    <Chip style={styles.origin}>
      <Icon size={12} strokeWidth={2.5} color={colors.textSecondary} />
      <Text style={styles.originText} numberOfLines={1}>
        {perf.isAttempt ? "Tentative" : (perf.workoutName ?? "Workout supprimé")}
      </Text>
    </Chip>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", gap: 14 },
  card: { borderRadius: 22 },
  // alignItems : la pastille d'origine garde sa largeur
  halfCard: {
    flex: 1,
    minWidth: 0,
    padding: 16,
    gap: 8,
    alignItems: "flex-start",
  },
  wideCard: {
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  column: { gap: 8 },
  right: { alignItems: "flex-end", flexShrink: 1 },
  label: { flexDirection: "row", alignItems: "center", gap: 6 },
  labelText: {
    ...body(600),
    fontSize: 11,
    letterSpacing: em(0.12, 11),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  valueRow: { flexDirection: "row", alignItems: "baseline", gap: 5 },
  value: { ...display(700), fontSize: 26, lineHeight: 26 * 1.1 },
  wideValue: { ...display(700), fontSize: 32, lineHeight: 32 * 1.05 },
  valueSuffix: { ...display(600), fontSize: 17 },
  empty: { color: colors.textTertiary },
  meta: { ...body(400), fontSize: 13, color: colors.textTertiary },
  metaStrong: { ...body(600), color: colors.text },
  origin: {
    maxWidth: "100%",
    height: 24,
    paddingHorizontal: 9,
    gap: 5,
  },
  originText: {
    ...body(600),
    flexShrink: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
});
