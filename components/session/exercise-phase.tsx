import { Check, Play, Square } from "lucide-react-native";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBands } from "@/components/bands-provider";
import { Chip } from "@/components/ui/chip";
import { FireButton } from "@/components/ui/fire-button";
import { FitScrollView } from "@/components/ui/fit-scroll-view";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { LiveFireButton } from "@/components/ui/live-fire-button";
import { RecordBadge } from "@/components/ui/record-badge";
import { Ring } from "@/components/ui/ring";
import {
  body,
  colors,
  display,
  em,
  gradients,
  screenBottom,
  shadows,
} from "@/constants/theme";
import { rise } from "@/constants/animations";
import { useCountdownDigitStyle } from "@/hooks/use-countdown-digit-style";
import { usePulse } from "@/hooks/use-pulse";
import { useSecondCycle } from "@/hooks/use-second-cycle";
import type { SessionStep } from "@/types/session";
import { formatDuration } from "@/utils/format-duration";
import { formatLoad, formatLoadCompact } from "@/utils/load";

// Animation d'entrée, sauf si « Réduire les animations » est activé
function motion<T>(reducedMotion: boolean, animation: T) {
  return reducedMotion ? undefined : animation;
}

const unitOf = (step: SessionStep) =>
  step.exerciseType === "reps" ? "reps" : "sec";

// ---- Éléments communs ----

// Records de la série. Sans charge : une pastille (le volume max). Avec une
// charge : Charge max et Volume max côte à côte, chacun avec son libellé.
function SetRecordBadges({
  step,
  size,
}: {
  step: SessionStep;
  size: "lg" | "md" | "sm";
}) {
  const { bandById } = useBands();
  const unit = unitOf(step);
  const { chargeMax, volumeMax } = step.records;

  if (step.loadType === "none") {
    return (
      <RecordBadge value={volumeMax?.value ?? null} unit={unit} size={size} />
    );
  }

  const timeSuffix = step.exerciseType === "time" ? " sec" : "";
  return (
    <View style={styles.recordPair}>
      <View style={styles.recordItem}>
        <Text style={styles.recordCaption}>Charge max</Text>
        <RecordBadge
          size="sm"
          label="Charge max sur cette série"
          value={
            chargeMax
              ? formatLoadCompact(step.loadType, chargeMax.load, bandById)
              : null
          }
          unit={chargeMax ? `× ${chargeMax.value}${timeSuffix}` : undefined}
        />
      </View>
      <View style={styles.recordItem}>
        <Text style={styles.recordCaption}>Volume max</Text>
        <RecordBadge
          size="sm"
          label="Volume max sur cette série"
          value={volumeMax?.value ?? null}
          unit={
            volumeMax
              ? `${unit} · ${formatLoadCompact(step.loadType, volumeMax.load, bandById)}`
              : undefined
          }
        />
      </View>
    </View>
  );
}

// Charge prévue, en pastille (« +10 kg », « Vert −15 kg »)
function LoadTag({ step }: { step: SessionStep }) {
  const { bandById } = useBands();
  if (step.loadType === "none") return null;
  return (
    <Chip style={styles.loadTag}>
      <Text style={styles.loadTagText}>
        {formatLoad(step.loadType, step.targetLoad, bandById)}
      </Text>
    </Chip>
  );
}

function SetChip({ step }: { step: SessionStep }) {
  return (
    <Chip style={styles.setChip}>
      <Text style={styles.setChipText}>
        Série {step.setNumber} / {step.totalSets}
      </Text>
    </Chip>
  );
}

// Taille du nom selon sa longueur : un nom long s'écrit plus petit, pour ne
// pas repousser le bouton d'action hors de l'écran.
function nameSize(name: string, base: number) {
  const length = name.length;
  if (length <= 12) return base;
  if (length <= 20) return Math.round(base * 0.8);
  if (length <= 30) return Math.round(base * 0.62);
  if (length <= 45) return Math.round(base * 0.5);
  return Math.round(base * 0.42);
}

// Nom de l'exercice, limité à 4 lignes (« … » au-delà) : filet de sécurité
// pour les noms très longs déjà enregistrés.
function ExerciseName({ name, base }: { name: string; base: number }) {
  const size = nameSize(name, base);
  return (
    <Text
      style={[
        styles.name,
        { fontSize: size, lineHeight: size, letterSpacing: em(-0.02, size) },
      ]}
      numberOfLines={4}
    >
      {name}
    </Text>
  );
}

// « Objectif : 45 sec » (« 8 reps · +10 kg » avec une charge), valeur en gras.
// `stacked` : dans le cadran du chrono, la charge passe sur sa propre ligne,
// étroite et centrée, pour ne pas déborder sur l'anneau.
function ObjectiveLine({
  step,
  size,
  stacked = false,
}: {
  step: SessionStep;
  size: number;
  stacked?: boolean;
}) {
  const { bandById } = useBands();
  const loadText =
    step.loadType === "none"
      ? ""
      : formatLoad(step.loadType, step.targetLoad, bandById);

  if (stacked) {
    return (
      <View style={styles.objectiveStack}>
        <Text
          style={[styles.objectiveLine, { fontSize: size }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          Objectif :{" "}
          <Text style={styles.objectiveStrong}>
            {step.targetValue} {unitOf(step)}
          </Text>
        </Text>
        {loadText !== "" && (
          <Text
            style={[
              styles.objectiveStrong,
              styles.centered,
              { fontSize: size },
            ]}
            numberOfLines={2}
            adjustsFontSizeToFit
          >
            {loadText}
          </Text>
        )}
      </View>
    );
  }

  const load = loadText === "" ? "" : ` · ${loadText}`;
  return (
    <Text style={[styles.objectiveLine, { fontSize: size }]}>
      Objectif :{" "}
      <Text style={styles.objectiveStrong}>
        {step.targetValue} {unitOf(step)}
        {load}
      </Text>
    </Text>
  );
}

// ---- État « prêt » : exercice en répétitions, ou en temps avant le chrono ----

function ReadyView({
  step,
  actionLabel,
  actionIcon,
  onAction,
}: {
  step: SessionStep;
  actionLabel: string;
  actionIcon: ReactNode;
  onAction: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  return (
    <FitScrollView
      contentContainerStyle={[
        styles.main,
        { paddingTop: 44, paddingBottom: screenBottom(48, insets.bottom) },
      ]}
    >
      {/* Les trois blocs apparaissent en montant, l'un après l'autre */}
      <Animated.View
        style={[styles.titleGroup, { gap: 14 }]}
        entering={motion(reducedMotion, rise(0))}
      >
        <SetChip step={step} />
        <ExerciseName name={step.exerciseName} base={54} />
      </Animated.View>

      <Animated.View
        style={styles.objectiveGroup}
        entering={motion(reducedMotion, rise(120))}
      >
        <Text style={styles.objectiveLabel}>Objectif :</Text>
        <View style={styles.bigValueRow}>
          <GradientText
            style={styles.bigValue}
            gradient={gradients.fireLive}
            sheen
          >
            {step.targetValue.toString()}
          </GradientText>
          <Text style={styles.bigUnit}>{unitOf(step)}</Text>
        </View>
        <LoadTag step={step} />
        <View style={styles.recordSpacer}>
          <SetRecordBadges step={step} size="lg" />
        </View>
        {step.previousValue === null && (
          <Text style={styles.firstTime}>(première fois sur cette série)</Text>
        )}
      </Animated.View>

      <Animated.View
        style={styles.ctaWrapper}
        entering={motion(reducedMotion, rise(240))}
      >
        <LiveFireButton
          label={actionLabel}
          onPress={onAction}
          icon={<View style={styles.ctaIcon}>{actionIcon}</View>}
          style={styles.cta}
          borderRadius={28}
          labelStyle={styles.ctaLabel}
        />
      </Animated.View>
    </FitScrollView>
  );
}

// ---- Décompte avant le chrono (5 → 1 par défaut, réglable) ----

// Courbe CSS « ease-out » de l'onde
const EASE_OUT = Easing.bezierFn(0, 0, 0.58, 1);

function CountdownView({
  step,
  startedAt,
  seconds,
}: {
  step: SessionStep;
  startedAt: number;
  /** Durée du décompte */
  seconds: number;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { cycle, elapsed, second } = useSecondCycle(startedAt, !reducedMotion);
  const digit = Math.max(1, seconds - second);

  // Chiffre : grossi → posé → s'efface, à chaque seconde
  const digitStyle = useCountdownDigitStyle(cycle, elapsed);

  // Anneau : se vide entièrement en une seconde.
  const ringProgress = useDerivedValue(() => 1 - cycle.value);

  // Onde : un anneau orange qui s'élargit de 0 à 40 dp autour du disque en
  // s'effaçant. Dans la maquette c'est une ombre CSS avec « spread » ; ici,
  // un disque orange derrière le cadran, qu'on agrandit (même rendu).
  const beatStyle = useAnimatedStyle(() => {
    const t = EASE_OUT(cycle.value);
    return {
      opacity: 1 - t,
      transform: [{ scale: 1 + (t * 40) / 145 }],
    };
  });

  return (
    <FitScrollView
      contentContainerStyle={[
        styles.main,
        { paddingTop: 36, paddingBottom: screenBottom(72, insets.bottom) },
      ]}
    >
      <Animated.View
        style={[styles.titleGroup, { gap: 14 }]}
        entering={motion(reducedMotion, rise(0))}
      >
        <SetChip step={step} />
        <ExerciseName name={step.exerciseName} base={46} />
        <View style={styles.objectiveRow}>
          <ObjectiveLine step={step} size={15} />
          <SetRecordBadges step={step} size="sm" />
        </View>
      </Animated.View>

      <View
        style={styles.countdownWrapper}
        accessibilityLiveRegion="assertive"
        accessibilityLabel={digit.toString()}
      >
        {!reducedMotion && (
          <Animated.View style={[styles.countdownBeat, beatStyle]} />
        )}
        <View style={styles.countdownDial}>
          <Ring
            id="countdown"
            size={290}
            radius={133}
            strokeWidth={6}
            trackColor="#191716"
            progress={reducedMotion ? 1 : ringProgress}
          />
          <Neu variant="in" style={styles.countdownInner}>
            <Animated.View style={reducedMotion ? undefined : digitStyle}>
              <GradientText style={styles.countdownDigit}>
                {digit.toString()}
              </GradientText>
            </Animated.View>
          </Neu>
        </View>
      </View>
    </FitScrollView>
  );
}

// ---- Chrono qui monte (pas de limite) ----

function TimingView({
  step,
  startedAt,
  onFinish,
}: {
  step: SessionStep;
  /** Heure de départ du chrono (fin du décompte) */
  startedAt: number;
  onFinish: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  // Horloge de l'affichage, calée sur les images : les secondes affichées
  // durent toutes exactement une seconde. `cycle` fait tourner le point.
  const { cycle, second } = useSecondCycle(startedAt, !reducedMotion);
  const reached = second >= step.targetValue;
  const targetMs = step.targetValue * 1000;

  // Anneau : recalculé à chaque image à partir de l'heure de départ, il
  // avance donc en continu (et non par crans d'une seconde) vers l'objectif.
  const progress = useSharedValue(0);
  useFrameCallback(() => {
    "worklet";
    progress.value = targetMs > 0 ? (Date.now() - startedAt) / targetMs : 1;
  }, !reducedMotion);
  const staticProgress = step.targetValue > 0 ? second / step.targetValue : 1;

  // Point clair : un tour complet par seconde, en partant du haut à chaque
  // changement de chiffre.
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${cycle.value * 360}deg` }],
  }));

  // Halo une fois l'objectif atteint : pulse entre une lueur douce et une
  // lueur forte. Une ombre ne s'anime pas directement : on superpose les deux
  // lueurs et on fait varier leur opacité en sens inverse.
  const pulse = usePulse(reached && !reducedMotion);
  const softHaloStyle = useAnimatedStyle(() => ({ opacity: 1 - pulse.value }));
  const strongHaloStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <FitScrollView
      contentContainerStyle={[
        styles.main,
        { paddingTop: 32, paddingBottom: screenBottom(48, insets.bottom) },
      ]}
    >
      <View style={[styles.titleGroup, { gap: 12 }]}>
        <SetChip step={step} />
        <ExerciseName name={step.exerciseName} base={46} />
      </View>

      <View style={styles.timerDial}>
        {reached && (
          <>
            <Animated.View style={[styles.timerHalo, softHaloStyle]} />
            <Animated.View
              style={[
                styles.timerHalo,
                styles.timerHaloStrong,
                strongHaloStyle,
              ]}
            />
          </>
        )}
        <Ring
          id="timer"
          size={300}
          radius={128}
          strokeWidth={16}
          trackColor="#191716"
          progress={reducedMotion ? staticProgress : progress}
          glow
        />
        {!reducedMotion && (
          <Animated.View style={[styles.timerDotOrbit, dotStyle]}>
            <View style={styles.timerDot} />
          </Animated.View>
        )}
        <View style={styles.timerInner}>
          <GradientText
            style={styles.timerValue}
            gradient={gradients.fireLive}
            sheen
          >
            {formatDuration(second)}
          </GradientText>
          <ObjectiveLine step={step} size={14} stacked />
        </View>
      </View>

      <View style={styles.timerBottom}>
        <SetRecordBadges step={step} size="md" />
        <FireButton
          label="Terminé"
          onPress={onFinish}
          icon={
            <Square
              size={18}
              strokeWidth={2}
              color={colors.onFire}
              fill={colors.onFire}
            />
          }
          style={styles.finishButton}
          labelStyle={styles.finishLabel}
        />
      </View>
    </FitScrollView>
  );
}

// ---- Phase Exercice : choisit l'état à afficher ----

export function ExercisePhaseView({
  step,
  exercisePhase,
  countdownStartedAt,
  countdownSeconds,
  onStartTimer,
  onFinishReps,
  onFinishTimer,
}: {
  step: SessionStep;
  exercisePhase: "idle" | "countdown" | "timing";
  /** Heure de début du décompte (null tant qu'il n'est pas lancé) */
  countdownStartedAt: number | null;
  /** Durée du décompte (Paramètres) ; à 0, le chrono part directement */
  countdownSeconds: number;
  onStartTimer: () => void;
  onFinishReps: () => void;
  onFinishTimer: () => void;
}) {
  if (step.exerciseType === "reps") {
    return (
      <ReadyView
        step={step}
        actionLabel="Série terminée"
        actionIcon={<Check size={26} strokeWidth={2.5} color={colors.onFire} />}
        onAction={onFinishReps}
      />
    );
  }

  if (exercisePhase === "countdown" && countdownStartedAt !== null) {
    return (
      <CountdownView
        step={step}
        startedAt={countdownStartedAt}
        seconds={countdownSeconds}
      />
    );
  }

  if (exercisePhase === "timing" && countdownStartedAt !== null) {
    return (
      <TimingView
        step={step}
        startedAt={countdownStartedAt + countdownSeconds * 1000}
        onFinish={onFinishTimer}
      />
    );
  }

  return (
    <ReadyView
      step={step}
      actionLabel="Lancer le chrono"
      actionIcon={
        <Play
          size={24}
          strokeWidth={2}
          color={colors.onFire}
          fill={colors.onFire}
        />
      }
      onAction={onStartTimer}
    />
  );
}

const styles = StyleSheet.create({
  // Style du contenu de <FitScrollView> : flexGrow (et non flex: 1) pour
  // qu'il puisse dépasser et défiler
  main: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  titleGroup: { alignItems: "center" },
  setChip: { height: 34, paddingHorizontal: 16 },
  setChipText: {
    ...display(700),
    fontSize: 14,
    letterSpacing: em(0.06, 14),
    color: colors.textSecondary,
  },
  name: { ...display(700), textAlign: "center" },

  // État « prêt »
  objectiveGroup: { alignItems: "center", gap: 10 },
  objectiveLabel: {
    ...body(600),
    fontSize: 13,
    letterSpacing: em(0.14, 13),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  bigValueRow: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  bigValue: { ...display(700), fontSize: 104, lineHeight: 104 * 0.95 },
  bigUnit: { ...display(700), fontSize: 22, color: colors.textSecondary },
  recordSpacer: { marginTop: 14 },
  // Deux records côte à côte (exercice chargé), qui passent à la ligne si
  // la place manque
  recordPair: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  recordItem: { alignItems: "center", gap: 6 },
  recordCaption: {
    ...body(600),
    fontSize: 11,
    letterSpacing: em(0.12, 11),
    textTransform: "uppercase",
    color: colors.textTertiary,
  },
  loadTag: { height: 34, paddingHorizontal: 14 },
  loadTagText: { ...display(700), fontSize: 17, color: colors.firstTime },
  firstTime: { ...body(400), fontSize: 14, color: colors.textTertiary },
  ctaWrapper: { alignSelf: "stretch" },
  cta: { height: 92, gap: 14 },
  ctaIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(26,15,10,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { fontSize: 21 },

  // Décompte
  objectiveRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  objectiveLine: { ...body(400), color: colors.textSecondary },
  objectiveStrong: { ...body(700), color: colors.text },
  // Largeur qui tient dans le disque intérieur (220 dp) sous le chrono
  objectiveStack: { maxWidth: 160, alignItems: "center", gap: 2 },
  centered: { textAlign: "center" },
  countdownWrapper: {
    width: 290,
    height: 290,
    alignItems: "center",
    justifyContent: "center",
  },
  countdownBeat: {
    position: "absolute",
    width: 290,
    height: 290,
    borderRadius: 145,
    backgroundColor: "rgba(255,120,40,0.5)",
  },
  countdownDial: {
    width: 290,
    height: 290,
    borderRadius: 145,
    backgroundImage: gradients.dial,
    boxShadow: shadows.up,
    alignItems: "center",
    justifyContent: "center",
  },
  countdownInner: {
    width: 236,
    height: 236,
    borderRadius: 118,
    alignItems: "center",
    justifyContent: "center",
  },
  countdownDigit: { ...display(700), fontSize: 168, lineHeight: 168 },

  // Chrono
  timerDial: {
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundImage: gradients.dial,
    boxShadow: shadows.up,
    alignItems: "center",
    justifyContent: "center",
  },
  timerHalo: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 150,
    // Lueur douce de l'animation « halo » (objectif atteint)
    boxShadow: "0 0 30px 2px rgba(255,140,40,0.35)",
  },
  // Le point tourne avec une vue carrée de la taille du cadran, pivotée sur
  // son centre ; le point est posé en haut, sur l'anneau (rayon 128).
  timerDotOrbit: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 300,
    height: 300,
  },
  timerDot: {
    position: "absolute",
    top: 150 - 128 - 4,
    left: 150 - 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FFE7A8",
  },
  timerHaloStrong: {
    // Lueur forte, au milieu de l'animation
    boxShadow: "0 0 60px 10px rgba(255,140,40,0.7)",
  },
  timerInner: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.background,
    boxShadow: shadows.in,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  timerValue: { ...display(700), fontSize: 72, lineHeight: 72 },
  timerBottom: { alignSelf: "stretch", alignItems: "center", gap: 22 },
  finishButton: {
    alignSelf: "stretch",
    height: 66,
    borderRadius: 22,
    gap: 10,
  },
  finishLabel: { fontSize: 18 },
});
