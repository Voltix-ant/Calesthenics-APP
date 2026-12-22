import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { body, colors, display, fireStops } from "@/constants/theme";

// Flamme du Profil, sous le pseudo (maquettes Profil et Profil-vide) :
// pastille « 12 semaines d'affilée », puis la semaine en cours, un segment
// par séance de l'objectif.
// Éteinte (0 semaine) : flamme grise. Le texte de la semaine passe sous les
// segments : avec 7 séances, les deux ne tiennent pas sur une ligne.

const FLAME =
  "M50 14 C60 32 74 42 74 62 C74 77 63 88 50 88 C37 88 26 77 26 62 C26 49 33 41 39 33 C40 43 44 49 48 51 C45 38 46 26 50 14 Z";

const plural = (count: number, word: string) =>
  `${word}${count > 1 ? "s" : ""}`;

export function WeekFlame({
  weeks,
  thisWeek,
  target,
}: {
  /** Semaines d'affilée en cours */
  weeks: number;
  /** Séances faites cette semaine */
  thisWeek: number;
  /** Séances à faire par semaine */
  target: number;
}) {
  const lit = weeks > 0;
  const weeksLabel = `${plural(weeks, "semaine")} d'affilée`;
  const sessionsLabel = plural(target, "séance");

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`Flamme : ${weeks} ${weeksLabel}. Cette semaine : ${thisWeek} ${plural(thisWeek, "séance")} sur ${target}.`}
    >
      <Neu variant="up-sm" style={styles.pill}>
        <View style={lit && styles.glow}>
          <Svg width={16} height={24} viewBox="24 12 52 78">
            <Defs>
              <LinearGradient id="week-flame" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={fireStops[0]} />
                <Stop offset="0.5" stopColor={fireStops[1]} />
                <Stop offset="1" stopColor={fireStops[2]} />
              </LinearGradient>
            </Defs>
            <Path d={FLAME} fill={lit ? "url(#week-flame)" : "#4E4743"} />
          </Svg>
        </View>
        {lit ? (
          <GradientText style={styles.weeks}>{String(weeks)}</GradientText>
        ) : (
          <Text style={[styles.weeks, styles.weeksOff]}>0</Text>
        )}
        <Text style={[styles.weeksLabel, !lit && styles.weeksLabelOff]}>
          {weeksLabel}
        </Text>
      </Neu>

      <View style={styles.week}>
        <View style={styles.segments}>
          {Array.from({ length: target }, (_, i) => (
            <View
              key={i}
              style={[styles.segment, i < thisWeek && styles.segmentOn]}
            />
          ))}
        </View>
        <Text style={styles.weekText}>
          <Text style={[styles.count, !lit && styles.countOff]}>
            {thisWeek} / {target}
          </Text>{" "}
          {sessionsLabel} cette semaine
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", gap: 12 },
  pill: {
    height: 44,
    paddingLeft: 15,
    paddingRight: 18,
    borderRadius: 22,
    backgroundImage: "linear-gradient(145deg, #2A2624, #1F1C1A)",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  // Lueur autour de la flamme allumée (drop-shadow de la maquette)
  glow: { filter: "drop-shadow(0px 0px 6px rgba(255,138,31,0.55))" },
  weeks: { ...display(700), fontSize: 22, lineHeight: 26 },
  weeksOff: { color: colors.textSecondary },
  weeksLabel: { ...body(500), fontSize: 14, color: colors.textSecondary },
  weeksLabelOff: { color: colors.textTertiary },
  week: { alignItems: "center", gap: 8 },
  segments: { flexDirection: "row", gap: 4 },
  segment: {
    width: 26,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#1A1716",
    boxShadow: "inset 1px 1px 2px rgba(0,0,0,0.6)",
  },
  segmentOn: {
    backgroundImage: "linear-gradient(90deg, #FFD23F, #FF8A1F)",
    boxShadow: "0 0 6px rgba(255,138,31,0.45)",
  },
  weekText: { ...body(400), fontSize: 13, color: colors.textSecondary },
  count: { ...display(600), color: colors.text },
  countOff: { color: colors.textSecondary },
});
