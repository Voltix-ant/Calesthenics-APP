import { ChevronLeft, ChevronRight, Flame } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Neu } from "@/components/ui/neu";
import { body, colors, display, gradients, shadows } from "@/constants/theme";
import {
  activityLevel,
  dayKey,
  TOP_LEVEL_SETS,
  type ActivityByDay,
  type DayActivity,
} from "@/utils/activity";

// Carte « Activité » du profil (inventaire §11, maquettes Profil et
// Profil-vide) : une case par jour de l'année, plus ou moins allumée selon le
// nombre de séries réalisées ce jour-là.
// Une colonne par semaine (du lundi au dimanche), défilable horizontalement.

const CELL = 13;
const GAP = 3;
const STEP = CELL + GAP; // une colonne (ou une ligne) de cases
const GRID_PAD = 2; // place pour le contour de la case choisie

/** Couleur des cases, du niveau 0 (rien) au niveau 4 (grosse journée) */
const LEVEL_COLORS = ["#302B28", "#6B2E10", "#A8441A", "#EE6A1F", "#FFC24A"];
const FUTURE_COLOR = "#2A2523";
const DISABLED_COLOR = "#4E4743";

const MONTHS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];
// Un libellé sur deux, comme GitHub : Lun, Mer, Ven, Dim
const WEEKDAYS = ["Lun", "", "Mer", "", "Ven", "", "Dim"];

/** « Mer. 9 déc. » */
function formatDay(date: Date) {
  const text = date.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** « 24 séries · Push day, 2 tentatives » */
function describeDay(day: DayActivity) {
  const what = [...day.workouts];
  if (day.attempts > 0) what.push(plural(day.attempts, "tentative"));
  return `${plural(day.sets, "série")} · ${what.join(", ")}`;
}

/** Disposition d'une année : colonnes de semaines commençant le lundi */
function yearLayout(year: number) {
  const first = new Date(year, 0, 1);
  // Cases vides avant le 1er janvier (lundi = 0)
  const offset = (first.getDay() + 6) % 7;
  const days = Math.round(
    (new Date(year + 1, 0, 1).getTime() - first.getTime()) / 86_400_000,
  );
  const weeks = Math.ceil((offset + days) / 7);
  /** Date de la case, ou null si elle est hors de l'année */
  const dateAt = (week: number, weekday: number) => {
    const index = week * 7 + weekday - offset;
    return index < 0 || index >= days ? null : new Date(year, 0, 1 + index);
  };
  /** Colonne de la semaine qui contient cette date de l'année */
  const weekOf = (date: Date) => {
    const index = Math.round(
      (new Date(year, date.getMonth(), date.getDate()).getTime() -
        first.getTime()) /
        86_400_000,
    );
    return Math.floor((offset + index) / 7);
  };
  return { weeks, dateAt, weekOf };
}

export function ActivityCalendar({ activity }: { activity: ActivityByDay }) {
  const today = new Date();
  const currentYear = today.getFullYear();
  const todayKey = dayKey(today);

  // Première année affichable : celle de la plus ancienne séance
  let firstYear = currentYear;
  for (const key of activity.keys()) {
    firstYear = Math.min(firstYear, Number(key.slice(0, 4)));
  }

  // Année choisie avec les flèches ; null = l'année en cours. Ainsi, au
  // 1er janvier, l'onglet passe tout seul à la nouvelle année (grille
  // vierge), même si l'appli est restée ouverte, au lieu de rester bloqué
  // sur l'année d'avant.
  const [chosenYear, setChosenYear] = useState<number | null>(null);
  const year = chosenYear ?? currentYear;
  const layout = yearLayout(year);

  // Jours actifs de l'année affichée, du plus ancien au plus récent
  const activeKeys = [...activity.keys()]
    .filter((key) => key.startsWith(`${year}-`))
    .sort();
  const lastActive = activeKeys.at(-1) ?? null;

  // Jour dont le détail est affiché sous le calendrier : celui qu'on a
  // touché dans l'année affichée, sinon le dernier jour actif de l'année
  const [picked, setPicked] = useState<{ year: number; key: string } | null>(
    null,
  );
  const selectedKey = picked?.year === year ? picked.key : lastActive;
  const selectedDay = selectedKey ? activity.get(selectedKey) : undefined;
  const selectedDate = selectedKey
    ? new Date(
        Number(selectedKey.slice(0, 4)),
        Number(selectedKey.slice(5, 7)) - 1,
        Number(selectedKey.slice(8, 10)),
      )
    : null;

  // ---- Défilement : on montre la fin de l'année, ou la semaine en cours ----
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // Largeur visible de la grille. Une ref plutôt qu'un état : la mise en
  // page et la taille du contenu arrivent dans un ordre variable, et chacune
  // doit voir la dernière valeur connue de l'autre.
  const viewportWidth = useRef(0);
  const contentWidth = layout.weeks * STEP - GAP + 2 * GRID_PAD;
  const scrollToRecent = (viewport: number) => {
    if (viewport === 0) return;
    // Année en cours : la semaine actuelle et la suivante à droite, pour voir
    // un peu de « futur » (cases grisées) comme dans la maquette
    const lastWeek =
      year === currentYear
        ? Math.min(layout.weeks - 1, layout.weekOf(today) + 1)
        : layout.weeks - 1;
    const right = (lastWeek + 1) * STEP - GAP + 2 * GRID_PAD;
    const x = Math.max(0, Math.min(contentWidth - viewport, right - viewport));
    scrollRef.current?.scrollTo({ x, animated: false });
  };

  const changeYear = (next: number) => {
    setChosenYear(next === currentYear ? null : next);
    setPicked(null);
  };

  // Appui sur la grille : la case sous le doigt (cases de 13 dp, trop
  // petites pour être des boutons chacune)
  const pickAt = (x: number, y: number) => {
    // Position mesurée depuis le coin de la première case ; un appui dans
    // l'espace entre deux cases compte pour la case d'avant
    const week = Math.floor(x / STEP);
    const weekday = Math.floor(y / STEP);
    if (week < 0 || week >= layout.weeks || weekday < 0 || weekday > 6) return;
    const date = layout.dateAt(week, weekday);
    // Hors de l'année, ou dans le futur : rien à montrer
    if (!date || date > today) return;
    setPicked({ year, key: dayKey(date) });
  };

  // Libellés des mois, au-dessus de la semaine qui contient le 1er
  const monthLabels = MONTHS.map((label, month) => ({
    label,
    week: layout.weekOf(new Date(year, month, 1)),
  }));

  const activeDays = activeKeys.length;
  const summary =
    activeDays === 0
      ? `Aucune séance en ${year}`
      : `${plural(activeDays, "jour")} d'entraînement en ${year}`;

  const canGoBack = year > firstYear;
  const canGoForward = year < currentYear;

  return (
    <Neu
      variant="up"
      style={styles.card}
      accessibilityLabel="Activité"
      accessible={false}
    >
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text style={styles.title} role="heading">
            Activité
          </Text>
          <Neu
            variant="in-sm"
            style={styles.stepper}
            accessibilityLabel="Année affichée"
            accessible={false}
          >
            <Pressable
              style={styles.step}
              disabled={!canGoBack}
              onPress={() => changeYear(year - 1)}
              accessibilityRole="button"
              accessibilityLabel={`Année précédente, ${year - 1}`}
              accessibilityState={{ disabled: !canGoBack }}
            >
              <ChevronLeft
                size={18}
                strokeWidth={2.2}
                color={canGoBack ? colors.text : DISABLED_COLOR}
              />
            </Pressable>
            <Text style={styles.year} accessibilityLiveRegion="polite">
              {year}
            </Text>
            <Pressable
              style={styles.step}
              disabled={!canGoForward}
              onPress={() => changeYear(year + 1)}
              accessibilityRole="button"
              accessibilityLabel={`Année suivante, ${year + 1}`}
              accessibilityState={{ disabled: !canGoForward }}
            >
              <ChevronRight
                size={18}
                strokeWidth={2.2}
                color={canGoForward ? colors.text : DISABLED_COLOR}
              />
            </Pressable>
          </Neu>
        </View>
        <Text style={styles.summary}>{summary}</Text>
      </View>

      <View style={styles.calendar}>
        <View style={styles.weekdays} importantForAccessibility="no">
          {WEEKDAYS.map((label, i) => (
            <Text key={i} style={styles.weekday}>
              {label}
            </Text>
          ))}
        </View>

        <View
          style={styles.viewport}
          onLayout={(e) => {
            viewportWidth.current = e.nativeEvent.layout.width;
            scrollToRecent(viewportWidth.current);
          }}
        >
          <ScrollView
            // Nouvelle année : la grille repart de sa fin
            key={year}
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={() => scrollToRecent(viewportWidth.current)}
            contentContainerStyle={styles.gridPadding}
          >
            {/* Un ScrollView horizontal range ses enfants en ligne : cette
                colonne remet les mois au-dessus des cases */}
            <View style={styles.grid}>
              <View style={styles.months}>
                {monthLabels.map(({ label, week }) => (
                  <Text
                    key={label}
                    style={[styles.month, { left: week * STEP }]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                ))}
              </View>
              <Pressable
                onPress={(e) =>
                  pickAt(e.nativeEvent.locationX, e.nativeEvent.locationY)
                }
                accessibilityRole="image"
                accessibilityLabel={`Calendrier ${year} : ${
                  activeDays === 0
                    ? "aucune séance"
                    : plural(activeDays, "jour") + " d'entraînement"
                }`}
                accessibilityHint="Touche un jour pour voir son détail"
              >
                {/* Les cases ignorent le toucher : sinon c'est la case touchée
                  qui reçoit l'appui, et sa position (locationX/Y) est
                  mesurée depuis son propre coin, pas depuis la grille */}
                <View pointerEvents="none" style={styles.weeks}>
                  {Array.from({ length: layout.weeks }, (_, week) => (
                    <View key={week} style={styles.week}>
                      {WEEKDAYS.map((_label, weekday) => {
                        const date = layout.dateAt(week, weekday);
                        if (!date)
                          return <View key={weekday} style={styles.cell} />;
                        const key = dayKey(date);
                        const level = activityLevel(
                          activity.get(key)?.sets ?? 0,
                        );
                        return (
                          <View
                            key={weekday}
                            style={[
                              styles.cell,
                              { backgroundColor: LEVEL_COLORS[level] },
                              level === 4 && styles.cellGlow,
                              date > today && styles.cellFuture,
                              key === todayKey && styles.cellToday,
                              key === selectedKey && styles.cellSelected,
                            ]}
                          />
                        );
                      })}
                    </View>
                  ))}
                </View>
              </Pressable>
            </View>
          </ScrollView>
          {/* Fondu à gauche : la grille s'efface au lieu d'être coupée net.
              La maquette utilise un masque CSS, que React Native n'a pas :
              on peint par-dessus un dégradé couleur de carte. */}
          <View pointerEvents="none" style={styles.fade} />
        </View>
      </View>

      {/* Détail du jour choisi, ou invitation si l'année est vide */}
      <View style={styles.detail} accessibilityLiveRegion="polite">
        {selectedDate ? (
          <>
            <View
              style={[
                styles.cell,
                {
                  backgroundColor:
                    LEVEL_COLORS[activityLevel(selectedDay?.sets ?? 0)],
                },
              ]}
            />
            <Text style={styles.detailText}>
              <Text style={styles.detailDate}>{formatDay(selectedDate)}</Text>
              <Text style={styles.detailMuted}>
                {" · "}
                {selectedDay ? describeDay(selectedDay) : "Aucune séance"}
              </Text>
            </Text>
          </>
        ) : (
          <>
            <Flame size={16} strokeWidth={2} color={colors.fireMid} />
            <Text style={[styles.detailText, styles.detailMuted]}>
              Chaque séance allumera une case.
            </Text>
          </>
        )}
      </View>

      <View
        style={styles.legend}
        accessible
        accessibilityLabel={`Légende : la couleur d'une case va de 0 à ${TOP_LEVEL_SETS} séries ou plus dans la journée`}
      >
        <Text style={styles.legendText}>Séries par jour</Text>
        <View style={styles.legendScale}>
          <Text style={[styles.legendText, styles.legendBefore]}>0</Text>
          {LEVEL_COLORS.map((color, level) => (
            <View
              key={color}
              style={[
                styles.cell,
                { backgroundColor: color },
                level === 4 && styles.cellGlow,
              ]}
            />
          ))}
          <Text style={[styles.legendText, styles.legendAfter]}>
            {TOP_LEVEL_SETS}+
          </Text>
        </View>
      </View>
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
    gap: 14,
  },
  head: { gap: 4, paddingHorizontal: 2 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: { ...display(700), fontSize: 18 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    padding: 2,
  },
  step: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  year: { ...display(600), fontSize: 15, minWidth: 44, textAlign: "center" },
  summary: { ...body(400), fontSize: 13, color: colors.textSecondary },
  calendar: { flexDirection: "row", gap: 8 },
  weekdays: { gap: GAP, paddingTop: 22 + GRID_PAD },
  weekday: {
    ...body(500),
    height: CELL,
    fontSize: 10,
    lineHeight: CELL,
    color: colors.textTertiary,
  },
  viewport: { flex: 1, minWidth: 0 },
  gridPadding: { padding: GRID_PAD },
  grid: { gap: 6 },
  months: { height: 16 },
  month: {
    ...body(500),
    position: "absolute",
    top: 0,
    fontSize: 10,
    lineHeight: 16,
    color: colors.textTertiary,
  },
  weeks: { flexDirection: "row", gap: GAP },
  week: { gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 3 },
  cellGlow: { boxShadow: "0 0 6px rgba(255,178,63,0.55)" },
  cellFuture: { backgroundColor: FUTURE_COLOR, opacity: 0.55 },
  cellToday: {
    outlineWidth: 1.5,
    outlineColor: colors.textSecondary,
    outlineOffset: -1.5,
    outlineStyle: "solid",
  },
  cellSelected: {
    outlineWidth: 2,
    outlineColor: colors.text,
    outlineOffset: 1,
    outlineStyle: "solid",
  },
  fade: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 36,
    backgroundImage:
      "linear-gradient(to right, rgba(37,33,31,1), rgba(37,33,31,0))",
  },
  // En creux (in-sm). Une simple View plutôt que <Neu> : elle accepte
  // accessibilityLiveRegion (le détail est relu quand il change)
  detail: {
    minHeight: 44,
    borderRadius: 14,
    boxShadow: shadows.inSm,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  detailText: { ...body(400), fontSize: 14, flexShrink: 1 },
  detailDate: { ...body(600) },
  detailMuted: { color: colors.textSecondary },
  // « Séries par jour » à gauche, l'échelle 0 → 25+ à droite
  legend: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 2,
  },
  legendScale: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendText: { ...body(400), fontSize: 11, color: colors.textTertiary },
  legendBefore: { marginRight: 3 },
  legendAfter: { marginLeft: 3 },
});
