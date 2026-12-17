import { ChartLine } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { useBands } from "@/components/bands-provider";
import { FireGradientDef } from "@/components/ui/fire-gradient-def";
import { Neu } from "@/components/ui/neu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  TitleDropdown,
  type TitleDropdownOption,
} from "@/components/ui/title-dropdown";
import { body, colors, display, em, fireStops, fonts } from "@/constants/theme";
import type { Exercise } from "@/types/exercise";
import type { ExerciseHistory, HistoryPerf } from "@/utils/exercise-history";
import {
  formatDayMonth,
  formatShortDate,
  parseSqliteDate,
} from "@/utils/format-date";
import { formatKg, formatLoad } from "@/utils/load";

// Graphique « Évolution » de la page d'un exercice (inventaire §9).
// Un point par séance ou tentative : sa meilleure série (règle Charge max).
// Deux graphiques l'un au-dessus de l'autre, sur le même axe de dates :
// reps (ou temps), puis charge. Jamais un seul graphique à deux échelles.
// Les tentatives ont des points creux, les workouts des points pleins : la
// différence passe par la forme, pas par la couleur.
//
// Le titre est aussi un menu, qui choisit la vue : « Évolution » (toutes les
// séances, sur une période) ou une vue Records (seulement les séances où le
// record a été battu, sur tout l'historique).

const CARD_COLOR = "#252220"; // fond de la carte, pour l'anneau des points
const GRID_COLOR = "rgba(255,236,220,0.07)";
const LOAD_COLOR = "#E8DCCF";
const LEFT = 26; // place des graduations
const RIGHT = 6;
const TOP = 8;
const BOTTOM = 6;
const POINT_RADIUS = 4.5;
/** Écart minimal entre deux points dessinés (dp) : en dessous, on en saute */
const MIN_POINT_SPACING = 14;

// ---- Vues ----

type View_ = "evolution" | "charge" | "volume";

function viewOptions(exercise: Exercise): TitleDropdownOption<View_>[] {
  const amount = exercise.type === "reps" ? "de reps" : "de temps";
  const evolution = {
    value: "evolution" as const,
    label: "Évolution",
    description: "La meilleure série de chaque séance",
  };
  // Poids du corps : charge max et volume max reviennent au même (le plus de
  // reps), une seule vue Records suffit
  if (exercise.load_type === "none") {
    return [
      evolution,
      {
        value: "charge",
        label: "Records",
        description: `Seulement les séances où tu as battu ton record ${amount}`,
      },
    ];
  }
  const harder =
    exercise.load_type === "band" ? "moins d'aide" : "une charge plus lourde";
  return [
    evolution,
    {
      value: "charge",
      label: "Records de charge",
      description: `Chaque point bat le précédent : ${harder}, ou la même avec plus ${amount}`,
    },
    {
      value: "volume",
      label: "Records de volume",
      description: `Chaque point bat le précédent : plus ${amount}, ou autant avec ${harder}`,
    },
  ];
}

// ---- Périodes ----

type Period = "week" | "month" | "6months" | "year" | "max";

const PERIODS: { value: Period; label: string }[] = [
  { value: "week", label: "Semaine" },
  { value: "month", label: "1 mois" },
  { value: "6months", label: "6 mois" },
  { value: "year", label: "1 an" },
  { value: "max", label: "Max" },
];

/** Début de la période, en remontant depuis maintenant ; null = tout */
function periodStart(period: Period): Date | null {
  const start = new Date();
  if (period === "week") start.setDate(start.getDate() - 7);
  else if (period === "month") start.setMonth(start.getMonth() - 1);
  else if (period === "6months") start.setMonth(start.getMonth() - 6);
  else if (period === "year") start.setFullYear(start.getFullYear() - 1);
  else return null;
  return start;
}

const inPeriod = (points: HistoryPerf[], period: Period) => {
  const start = periodStart(period);
  return start === null
    ? points
    : points.filter((p) => parseSqliteDate(p.performedAt) >= start);
};

// Période affichée à l'ouverture : 6 mois s'ils contiennent au moins deux
// séances, sinon tout (pour ne jamais ouvrir sur un graphique vide alors
// qu'il y a un historique)
const defaultPeriod = (points: HistoryPerf[]): Period =>
  inPeriod(points, "6months").length >= 2 ? "6months" : "max";

// ---- Échelle : trois graduations « rondes » (ex. 70 / 75 / 80) ----
// L'échelle part de la plus petite valeur, pas de 0 : les écarts autour de
// 10 reps ou de 75 kg restent bien visibles.

function niceDomain(values: number[]) {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const magnitude = 10 ** Math.floor(Math.log10((max - min) / 2));
  let step = magnitude * 50;
  for (const factor of [1, 2, 2.5, 5, 10, 20, 25, 50]) {
    const candidate = factor * magnitude;
    if (Math.floor(min / candidate) * candidate + 2 * candidate >= max) {
      step = candidate;
      break;
    }
  }
  const lo = Math.floor(min / step) * step;
  return { lo, hi: lo + 2 * step };
}

type Series = {
  values: number[];
  /** Libellé d'une graduation (« +30 », « −20 », « 45 ») */
  tickLabel: (value: number) => string;
};

// ---- Un graphique (une courbe) ----

function LineChart({
  width,
  height,
  series,
  points,
  color,
  fire,
  selected,
  accessibilityLabel,
}: {
  width: number;
  height: number;
  series: Series;
  points: HistoryPerf[];
  /** Couleur de la courbe et des points (ignorée si `fire`) */
  color: string;
  /** Courbe en dégradé feu avec une aire sous la courbe */
  fire?: boolean;
  selected: number | null;
  accessibilityLabel: string;
}) {
  const { lo, hi } = niceDomain(series.values);
  const plotBottom = height - BOTTOM;
  const y = (v: number) =>
    plotBottom - ((v - lo) / (hi - lo)) * (plotBottom - TOP);
  const x = (i: number) =>
    LEFT + (i * (width - LEFT - RIGHT)) / Math.max(1, series.values.length - 1);
  const ticks = [hi, (hi + lo) / 2, lo];

  const line = series.values
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i)} ${y(v)}`)
    .join(" ");
  const last = series.values.length - 1;
  const area = `${line} L${x(last)} ${plotBottom} L${x(0)} ${plotBottom} Z`;
  const pointColor = fire ? fireStops[1] : color;

  // Points trop serrés : on n'en dessine qu'un sur `stride` (1 sur 2, 1 sur
  // 3…), en comptant depuis le dernier pour qu'il soit toujours affiché. La
  // courbe, elle, passe par toutes les séances.
  const spacing = last > 0 ? (width - LEFT - RIGHT) / last : Infinity;
  const stride = Math.max(1, Math.ceil(MIN_POINT_SPACING / spacing));
  const drawPoint = (i: number) => (last - i) % stride === 0 || i === selected;

  return (
    <Svg
      width={width}
      height={height}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Defs>
        <LinearGradient id="chart-line" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={fireStops[0]} />
          <Stop offset="0.55" stopColor={fireStops[1]} />
          <Stop offset="1" stopColor={fireStops[2]} />
        </LinearGradient>
        <LinearGradient id="chart-area" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={fireStops[1]} stopOpacity={0.22} />
          <Stop offset="1" stopColor={fireStops[1]} stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {ticks.map((tick) => (
        <Path
          key={`grid-${tick}`}
          d={`M${LEFT} ${y(tick)}H${width - RIGHT}`}
          stroke={GRID_COLOR}
          strokeDasharray="3 4"
        />
      ))}
      {ticks.map((tick) => (
        <SvgText
          key={`tick-${tick}`}
          x={0}
          y={y(tick) + 4}
          fontSize={10}
          fontFamily={fonts.body500}
          fill={colors.textTertiary}
        >
          {series.tickLabel(tick)}
        </SvgText>
      ))}

      {selected !== null && (
        <Path
          d={`M${x(selected)} ${TOP}V${plotBottom}`}
          stroke="rgba(255,138,31,0.35)"
          strokeDasharray="2 4"
        />
      )}

      {fire && <Path d={area} fill="url(#chart-area)" />}
      <Path
        d={line}
        fill="none"
        stroke={fire ? "url(#chart-line)" : color}
        strokeWidth={fire ? 2.5 : 2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {series.values.map((v, i) =>
        drawPoint(i) ? (
          <Circle
            key={i}
            cx={x(i)}
            cy={y(v)}
            r={i === selected ? POINT_RADIUS + 1.5 : POINT_RADIUS}
            // Tentative : point creux ; workout : point plein
            fill={points[i].isAttempt ? CARD_COLOR : pointColor}
            stroke={points[i].isAttempt ? pointColor : CARD_COLOR}
            strokeWidth={2}
          />
        ) : null,
      )}
    </Svg>
  );
}

// ---- Le graphique complet ----

export function ProgressChart({
  exercise,
  history,
}: {
  exercise: Exercise;
  history: ExerciseHistory;
}) {
  const { bandById } = useBands();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [view, setView] = useState<View_>("evolution");
  // Toutes les séances et tentatives, de la plus ancienne à la plus récente
  const allPoints = history.points;
  const [period, setPeriod] = useState<Period>(() => defaultPeriod(allPoints));
  const isRecords = view !== "evolution";

  // Points affichés : tout le reste du graphique travaille dessus. Les vues
  // Records couvrent toujours tout l'historique.
  const points =
    view === "charge"
      ? history.chargeRecords
      : view === "volume"
        ? history.volumeRecords
        : inPeriod(allPoints, period);

  const unit = exercise.type === "reps" ? "reps" : "sec";
  const loaded = exercise.load_type !== "none";
  const valueTitle = exercise.type === "reps" ? "Reps" : "Temps (sec)";
  const loadTitle =
    exercise.load_type === "band" ? "Aide de l'élastique (kg)" : "Charge (kg)";

  const describe = (perf: HistoryPerf) =>
    `${perf.value} ${unit}${
      loaded ? ` · ${formatLoad(exercise.load_type, perf.load, bandById)}` : ""
    }`;

  if (allPoints.length === 0) {
    return (
      <Neu variant="up" surface="card" style={[styles.card, styles.emptyCard]}>
        <Text style={styles.title} role="heading">
          Évolution
        </Text>
        <View style={styles.emptyBody}>
          <Neu variant="in" style={styles.emptyMedallion}>
            <ChartLine size={34} strokeWidth={1.75} color="url(#chart-empty)">
              <FireGradientDef id="chart-empty" />
            </ChartLine>
          </Neu>
          {/* Séances seulement mises de côté (faites avant le passage sur
              élastique) : l'exercice a bien été réalisé */}
          {history.sessionCount > 0 ? (
            <>
              <Text style={styles.emptyTitle}>
                Pas encore réalisé sur élastique
              </Text>
              <Text style={styles.emptyText}>
                Tes séances d'avant le passage sur élastique ne comptent pas :
                ta progression s'affichera dès ta prochaine séance.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.emptyTitle}>Pas encore réalisé</Text>
              <Text style={styles.emptyText}>
                Fais une tentative ou ajoute-le à un workout : ta progression
                s'affichera ici.
              </Text>
            </>
          )}
        </View>
      </Neu>
    );
  }

  // Avec une période vide, ces trois-là sont undefined : ils ne servent
  // qu'aux affichages qui demandent au moins un point
  const first = points[0];
  const lastPoint = points[points.length - 1];
  const middle = points[Math.floor((points.length - 1) / 2)];
  const valueSeries: Series = {
    values: points.map((p) => p.value),
    tickLabel: (v) => formatKg(v),
  };
  const loadSeries: Series = {
    values: points.map((p) => p.score),
    tickLabel: (v) =>
      v > 0 ? `+${formatKg(v)}` : v < 0 ? `−${formatKg(-v)}` : "0",
  };
  const pointsDescription = isRecords
    ? "de chaque record battu"
    : "de la meilleure série de chaque séance";
  const range =
    points.length > 0
      ? `du ${formatShortDate(first.performedAt)} au ${formatShortDate(lastPoint.performedAt)}`
      : "";

  // Appui sur le graphique : sélectionne le point le plus proche
  const selectAt = (locationX: number) => {
    if (points.length < 2 || width === 0) return;
    const ratio = (locationX - LEFT) / (width - LEFT - RIGHT);
    const index = Math.round(ratio * (points.length - 1));
    const clamped = Math.min(points.length - 1, Math.max(0, index));
    setSelected((prev) => (prev === clamped ? null : clamped));
  };
  const selectedPoint = selected === null ? null : points[selected];

  return (
    <Neu variant="up" surface="card" style={styles.card}>
      <View style={styles.header}>
        {/* Avec une seule séance, il n'y a rien d'autre à montrer : pas de menu */}
        {allPoints.length > 1 ? (
          <TitleDropdown
            options={viewOptions(exercise)}
            value={view}
            onChange={(value) => {
              setView(value);
              // L'index sélectionné ne désigne plus le même point
              setSelected(null);
            }}
            titleStyle={styles.title}
            accessibilityLabel="Vue du graphique"
          />
        ) : (
          <Text style={styles.title} role="heading">
            Évolution
          </Text>
        )}
        <View style={styles.legend} accessibilityLabel="Légende">
          <LegendItem hollow={false} label="Workout" />
          <LegendItem hollow label="Tentative" />
        </View>
      </View>

      {/* Période affichée (inutile avec une seule séance en tout, et en vue
          Records, qui couvre tout l'historique) */}
      {allPoints.length > 1 && !isRecords && (
        <SegmentedControl
          size="sm"
          options={PERIODS}
          value={period}
          onChange={(value) => {
            setPeriod(value);
            // L'index sélectionné ne désigne plus le même point
            setSelected(null);
          }}
          accessibilityLabel="Période du graphique"
        />
      )}

      {points.length === 0 && (
        <Text style={[styles.footnote, styles.centered, styles.emptyPeriod]}>
          Aucune séance sur cette période.
        </Text>
      )}

      {selectedPoint && (
        <Text style={styles.selection}>
          {formatShortDate(selectedPoint.performedAt)} —{" "}
          <Text style={styles.selectionStrong}>{describe(selectedPoint)}</Text>
          {selectedPoint.isAttempt
            ? " · Tentative"
            : selectedPoint.workoutName
              ? ` · ${selectedPoint.workoutName}`
              : ""}
        </Text>
      )}

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && points.length === 1 && (
          <SinglePoint
            width={width}
            title={loaded ? describe(first) : `${first.value} ${unit}`}
            date={formatDayMonth(first.performedAt)}
            hollow={first.isAttempt}
            valueTitle={valueTitle}
          />
        )}

        {width > 0 && points.length > 1 && (
          <Pressable
            onPress={(e) => selectAt(e.nativeEvent.locationX)}
            accessibilityHint="Touche le graphique pour voir le détail d'un point"
            style={styles.charts}
          >
            <Text style={styles.seriesLabel}>{valueTitle}</Text>
            <LineChart
              width={width}
              height={loaded ? 104 : 156}
              series={valueSeries}
              points={points}
              color={fireStops[1]}
              fire
              selected={selected}
              accessibilityLabel={`${valueTitle} ${pointsDescription}, ${range} : ${valueSeries.values.join(", ")}`}
            />

            {loaded && (
              <>
                <Text style={[styles.seriesLabel, styles.secondLabel]}>
                  {loadTitle}
                </Text>
                <LineChart
                  width={width}
                  height={104}
                  series={loadSeries}
                  points={points}
                  color={LOAD_COLOR}
                  selected={selected}
                  accessibilityLabel={`${loadTitle} ${pointsDescription} : ${loadSeries.values.map(loadSeries.tickLabel).join(", ")} kg`}
                />
              </>
            )}

            {/* Axe des dates : première, milieu, dernière */}
            <View style={styles.dateAxis}>
              <Text style={styles.axisText}>
                {formatDayMonth(first.performedAt)}
              </Text>
              {points.length > 2 && (
                <Text style={styles.axisText}>
                  {formatDayMonth(middle.performedAt)}
                </Text>
              )}
              <Text style={styles.axisText}>
                {formatDayMonth(lastPoint.performedAt)}
              </Text>
            </View>
          </Pressable>
        )}
      </View>

      {exercise.load_type === "band" && points.length > 1 && (
        <Text style={styles.footnote}>
          Plus la courbe monte, moins l'élastique aide. 0 = sans élastique.
        </Text>
      )}
      {points.length === 1 && (
        <Text style={[styles.footnote, styles.centered]}>
          {allPoints.length === 1
            ? "Un seul point pour l'instant : la courbe apparaîtra dès la prochaine séance."
            : isRecords
              ? "Ton premier record n'a pas encore été battu : la courbe apparaîtra dès que tu feras mieux."
              : "Une seule séance sur cette période : choisis une période plus longue pour voir la courbe."}
        </Text>
      )}
    </Neu>
  );
}

// Un seul point : affiché seul, avec sa valeur au-dessus et sa date
function SinglePoint({
  width,
  title,
  date,
  hollow,
  valueTitle,
}: {
  width: number;
  title: string;
  date: string;
  hollow: boolean;
  valueTitle: string;
}) {
  const height = 156;
  const cx = width / 2 + LEFT / 2;
  const cy = 73;
  return (
    <>
      <Text style={styles.seriesLabel}>{valueTitle}</Text>
      <Svg
        width={width}
        height={height}
        accessibilityRole="image"
        accessibilityLabel={`Une seule séance : ${title}, le ${date}`}
      >
        {[8, 73, 138].map((gy) => (
          <Path
            key={gy}
            d={`M${LEFT} ${gy}H${width - RIGHT}`}
            stroke={GRID_COLOR}
            strokeDasharray="3 4"
          />
        ))}
        <Path
          d={`M${cx} ${cy}V138`}
          stroke="rgba(255,138,31,0.35)"
          strokeDasharray="2 4"
        />
        <Circle
          cx={cx}
          cy={cy}
          r={6}
          fill={hollow ? CARD_COLOR : fireStops[1]}
          stroke={hollow ? fireStops[1] : CARD_COLOR}
          strokeWidth={2}
        />
        <SvgText
          x={cx}
          y={56}
          textAnchor="middle"
          fontSize={14}
          fontFamily={fonts.display700}
          fill={colors.text}
        >
          {title}
        </SvgText>
        <SvgText
          x={cx}
          y={153}
          textAnchor="middle"
          fontSize={10}
          fontFamily={fonts.body500}
          fill={colors.textTertiary}
        >
          {date}
        </SvgText>
      </Svg>
    </>
  );
}

function LegendItem({ hollow, label }: { hollow: boolean; label: string }) {
  return (
    <View style={styles.legendItem}>
      <Svg width={22} height={10} viewBox="0 0 22 10">
        <Path
          d="M1 5H21"
          stroke={fireStops[1]}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Circle
          cx={11}
          cy={5}
          r={hollow ? 3.6 : 4}
          fill={hollow ? CARD_COLOR : fireStops[1]}
          stroke={hollow ? fireStops[1] : CARD_COLOR}
          strokeWidth={hollow ? 1.8 : 1.5}
        />
      </Svg>
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 12,
  },
  emptyCard: { paddingBottom: 26, gap: 18 },
  header: {
    flexDirection: "row",
    // « Records de volume » est long : la légende passe alors en dessous
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 12,
    rowGap: 8,
  },
  title: { ...display(700), fontSize: 18 },
  legend: { flexDirection: "row", gap: 14 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendText: { ...body(500), fontSize: 12, color: colors.textSecondary },
  selection: { ...body(400), fontSize: 13, color: colors.textSecondary },
  selectionStrong: { ...body(600), color: colors.text },
  charts: { gap: 12 },
  seriesLabel: {
    ...body(600),
    fontSize: 11,
    letterSpacing: em(0.12, 11),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  secondLabel: { marginTop: 4 },
  dateAxis: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingLeft: LEFT,
    marginTop: -6,
  },
  axisText: { ...body(500), fontSize: 10, color: colors.textTertiary },
  footnote: {
    ...body(400),
    fontSize: 12,
    lineHeight: 12 * 1.45,
    color: colors.textTertiary,
  },
  centered: { textAlign: "center", fontSize: 13 },
  emptyPeriod: { paddingVertical: 28 },
  emptyBody: { alignItems: "center", gap: 14, paddingTop: 4 },
  emptyMedallion: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { ...display(700), fontSize: 17 },
  emptyText: {
    ...body(400),
    maxWidth: 260,
    fontSize: 14,
    lineHeight: 14 * 1.5,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
