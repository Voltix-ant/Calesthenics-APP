import { StyleSheet, Text, View } from "react-native";

import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { body, colors, display, gradients, shadows } from "@/constants/theme";
import { formatShortDate } from "@/utils/format-date";
import { formatStat, formatTrainingTime, type Stats } from "@/utils/stats";

// Carte « Statistiques » du Profil (maquettes Profil et Profil-vide) : six
// cases en creux sur deux colonnes. Une valeur à 0 est grise.

export function StatsCard({
  stats,
  recordsBeaten,
  bestStreak,
}: {
  stats: Stats;
  recordsBeaten: number;
  /** Meilleure flamme, en semaines */
  bestStreak: number;
}) {
  const time = formatTrainingTime(stats.seconds);

  return (
    <Neu variant="up" style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} role="heading">
          Statistiques
        </Text>
        <Text style={styles.subtitle}>
          {stats.firstSessionAt
            ? `Depuis le ${formatShortDate(stats.firstSessionAt)}`
            : "Aucune séance pour l'instant"}
        </Text>
      </View>

      <View style={styles.grid}>
        <Stat label="Séances" value={stats.sessions} />
        <Stat label="Séries" value={stats.sets} />
        <Stat label="Répétitions" value={stats.reps} />
        <Stat
          label="Temps d'entraînement"
          value={stats.seconds}
          text={time.value}
          unit={time.unit}
        />
        <Stat label="Records battus" value={recordsBeaten} />
        <Stat label="Meilleure flamme" value={bestStreak} unit="sem." />
      </View>
    </Neu>
  );
}

function Stat({
  label,
  value,
  text = formatStat(value),
  unit,
}: {
  label: string;
  value: number;
  /** Valeur affichée, si elle diffère de `value` */
  text?: string;
  unit?: string;
}) {
  const lit = value > 0;
  return (
    <View
      style={styles.stat}
      accessible
      accessibilityLabel={`${label} : ${text}${unit ? ` ${unit}` : ""}`}
    >
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.valueRow}>
        {lit ? (
          <GradientText
            style={styles.value}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {text}
          </GradientText>
        ) : (
          <Text style={[styles.value, styles.valueOff]}>{text}</Text>
        )}
        {unit && <Text style={styles.unit}>{unit}</Text>}
      </View>
    </View>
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
    gap: 14,
  },
  head: { gap: 4, paddingHorizontal: 2 },
  title: { ...display(700), fontSize: 18 },
  subtitle: { ...body(400), fontSize: 13, color: colors.textSecondary },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: {
    // Deux colonnes : la moitié moins la moitié de l'écart
    flexBasis: "45%",
    flexGrow: 1,
    gap: 6,
    paddingTop: 13,
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderRadius: 16,
    boxShadow: shadows.inSm,
  },
  label: { ...body(500), fontSize: 12, color: colors.textTertiary },
  valueRow: { flexDirection: "row", alignItems: "baseline" },
  value: { ...display(700), fontSize: 26, lineHeight: 28, flexShrink: 1 },
  valueOff: { color: colors.textTertiary },
  unit: {
    ...body(600),
    fontSize: 13,
    color: colors.textSecondary,
    marginLeft: 4,
  },
});
