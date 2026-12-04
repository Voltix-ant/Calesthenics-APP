import { ArrowRight, ChevronsRight } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { useBands } from "@/components/bands-provider";
import { BandSelect } from "@/components/load/band-select";
import { WeightInput } from "@/components/load/weight-input";
import { formatLoad, type SetLoad } from "@/utils/load";
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FireButton } from "@/components/ui/fire-button";
import { FitScrollView } from "@/components/ui/fit-scroll-view";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { Ring } from "@/components/ui/ring";
import { Stepper } from "@/components/ui/stepper";
import { pop, rise } from "@/constants/animations";
import {
  body,
  colors,
  display,
  em,
  pressed,
  screenBottom,
} from "@/constants/theme";
import { usePulse } from "@/hooks/use-pulse";
import { useSecondsUntil } from "@/hooks/use-second-cycle";
import type { SessionStep } from "@/types/session";
import { formatDuration } from "@/utils/format-duration";

const unitOf = (step: SessionStep) =>
  step.exerciseType === "reps" ? "reps" : "sec";

// Phase entre deux séries : réglage de la valeur réalisée, puis repos (ou fin
// de séance après la dernière série).
export function ReviewPhaseView({
  step,
  reviewValue,
  onChangeReviewValue,
  onAdjustReviewValue,
  reviewLoad,
  onChangeReviewLoad,
  restEndsAt,
  isLastStep,
  nextStep,
  onContinue,
  onGoToRecap,
  doneText,
  previousLabel,
}: {
  /** Texte après la dernière série (« Séance terminée ! ») */
  doneText: string;
  /** Libellé de la valeur précédente (« La dernière fois », « Record à battre ») */
  previousLabel: string;
  step: SessionStep;
  reviewValue: number;
  onChangeReviewValue: (value: number) => void;
  onAdjustReviewValue: (delta: number) => void;
  /** Charge réalisée (exercice lesté ou à élastique) */
  reviewLoad: SetLoad;
  onChangeReviewLoad: (load: SetLoad) => void;
  /** Heure de fin du repos (null : pas de repos) */
  restEndsAt: number | null;
  isLastStep: boolean;
  nextStep: SessionStep | null;
  onContinue: () => void;
  onGoToRecap: () => void;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { bandById } = useBands();
  const restTotalMs = step.restAfterSeconds * 1000;
  const endsAt = restEndsAt ?? 0;

  // Compte à rebours affiché, calé sur les images (secondes régulières)
  const restRemaining = useSecondsUntil(endsAt);
  const resting = restRemaining > 0;

  // Anneau : se vide en continu, recalculé à chaque image
  const ringProgress = useSharedValue(1);
  useFrameCallback(() => {
    "worklet";
    ringProgress.value =
      restTotalMs > 0 ? (endsAt - Date.now()) / restTotalMs : 0;
  }, resting && !reducedMotion);

  // Halo de fin de repos : pulse entre une lueur douce et une lueur forte
  const pulse = usePulse(!resting && !isLastStep && !reducedMotion);
  const softHaloStyle = useAnimatedStyle(() => ({ opacity: 1 - pulse.value }));
  const strongHaloStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const enter = (animation: ReturnType<typeof rise>) =>
    reducedMotion ? undefined : animation;

  return (
    <FitScrollView
      contentContainerStyle={[
        styles.main,
        { paddingBottom: screenBottom(44, insets.bottom) },
      ]}
    >
      <Animated.View entering={enter(rise(0))}>
        <Neu variant="up" surface="card" style={styles.resultCard}>
          <Text style={styles.resultTitle}>
            Résultat —{" "}
            <Text style={styles.strong}>
              {step.exerciseName}, série {step.setNumber}
            </Text>
          </Text>
          <Stepper
            value={reviewValue}
            onChange={onChangeReviewValue}
            onAdjust={onAdjustReviewValue}
          />
          <Text style={styles.resultUnit}>{unitOf(step)}</Text>

          {/* Charge réalisée, pré-remplie avec la charge prévue */}
          {step.loadType !== "none" && (
            <>
              <Neu variant="in-sm" style={styles.divider} />
              <Text style={styles.loadLabel}>
                {step.loadType === "weight" ? "Lest" : "Élastique"}
              </Text>
              {step.loadType === "weight" ? (
                <>
                  <WeightInput
                    variant="stepper"
                    value={reviewLoad.kg}
                    onChange={(kg) => onChangeReviewLoad({ ...reviewLoad, kg })}
                    accessibilityLabel="Charge réalisée, en kg"
                  />
                  <Text style={styles.resultUnit}>kg ajoutés</Text>
                </>
              ) : (
                <View style={styles.bandSelect}>
                  <BandSelect
                    size="large"
                    bandId={reviewLoad.bandId}
                    onChange={(bandId) =>
                      onChangeReviewLoad({ ...reviewLoad, bandId })
                    }
                    accessibilityLabel="Élastique utilisé"
                  />
                </View>
              )}
            </>
          )}

          {/* Rappel de la fois précédente, pour comparer avant de valider */}
          <Text style={styles.previous}>
            {step.previousValue !== null ? `${previousLabel} : ` : "Objectif : "}
            <Text style={styles.previousStrong}>
              {step.previousValue ?? step.targetValue} {unitOf(step)}
              {step.loadType !== "none" &&
                ` · ${formatLoad(
                  step.loadType,
                  step.previousLoad ?? step.targetLoad,
                  bandById,
                )}`}
            </Text>
            {step.previousValue === null && " · première fois"}
          </Text>
        </Neu>
      </Animated.View>

      <Animated.View style={styles.restArea} entering={enter(rise(120))}>
        {isLastStep ? (
          <GradientText style={styles.doneText}>{doneText}</GradientText>
        ) : (
          <>
            <Text style={styles.restLabel}>Repos</Text>
            {resting ? (
              <Neu variant="in" style={styles.restDial}>
                <Ring
                  id="rest"
                  size={224}
                  radius={96}
                  strokeWidth={8}
                  progress={
                    reducedMotion
                      ? restRemaining / Math.max(1, step.restAfterSeconds)
                      : ringProgress
                  }
                  opacity={0.9}
                />
                <Text style={styles.restTime}>
                  {formatDuration(restRemaining)}
                </Text>
              </Neu>
            ) : (
              <Neu variant="in" style={styles.restDial}>
                {/* Une ombre ne s'anime pas directement : deux lueurs
                    superposées dont les opacités varient en sens inverse */}
                <Animated.View
                  style={[styles.halo, styles.haloSoft, softHaloStyle]}
                />
                <Animated.View
                  style={[styles.halo, styles.haloStrong, strongHaloStyle]}
                />
                <Animated.View entering={enter(pop())}>
                  <GradientText style={styles.restTime}>0:00</GradientText>
                </Animated.View>
              </Neu>
            )}
            {nextStep && (
              <Text style={styles.nextUp}>
                À suivre :{" "}
                <Text style={styles.strong}>
                  {nextStep.exerciseName} — série {nextStep.setNumber}/
                  {nextStep.totalSets} ({nextStep.targetValue}{" "}
                  {unitOf(nextStep)}
                  {nextStep.loadType !== "none" &&
                    ` · ${formatLoad(nextStep.loadType, nextStep.targetLoad, bandById)}`}
                  )
                </Text>
              </Text>
            )}
          </>
        )}
      </Animated.View>

      {isLastStep ? (
        <FireButton
          label="Passer au récap"
          onPress={onGoToRecap}
          iconAfter={
            <ArrowRight size={18} strokeWidth={2} color={colors.onFire} />
          }
          style={styles.bottomButton}
          labelStyle={styles.bottomLabel}
        />
      ) : resting ? (
        <Neu
          variant="up-sm"
          surface="flat"
          style={[styles.bottomButton, styles.skipButton]}
          pressedStyle={pressed}
          onPress={onContinue}
        >
          <Text style={styles.skipLabel}>Passer</Text>
          <ChevronsRight size={18} strokeWidth={2} color={colors.fireMid} />
        </Neu>
      ) : (
        <Animated.View entering={enter(pop())}>
          <FireButton
            label="Continuer"
            onPress={onContinue}
            iconAfter={
              <ArrowRight size={18} strokeWidth={2} color={colors.onFire} />
            }
            style={styles.bottomButton}
            labelStyle={styles.bottomLabel}
          />
        </Animated.View>
      )}
    </FitScrollView>
  );
}

const styles = StyleSheet.create({
  // Contenu de <FitScrollView> : flexGrow, pas flex: 1
  main: {
    flexGrow: 1,
    paddingTop: 28,
    paddingHorizontal: 24,
    gap: 26,
  },
  resultCard: {
    borderRadius: 26,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 20,
    alignItems: "center",
    gap: 16,
  },
  resultTitle: {
    ...body(400),
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
  },
  strong: { ...body(600), color: colors.text },
  resultUnit: { ...body(600), fontSize: 15, color: colors.textSecondary },
  divider: { alignSelf: "stretch", height: 3, borderRadius: 3 },
  loadLabel: {
    ...body(600),
    fontSize: 12,
    letterSpacing: em(0.12, 12),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  bandSelect: { alignSelf: "stretch" },
  previous: {
    ...body(400),
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: "center",
  },
  previousStrong: { ...body(600), color: colors.textSecondary },
  restArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  restLabel: {
    ...body(600),
    fontSize: 13,
    letterSpacing: em(0.14, 13),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  restDial: {
    width: 224,
    height: 224,
    borderRadius: 112,
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 112,
  },
  // Lueurs de début/milieu de l'animation « halo » (repos terminé)
  haloSoft: { boxShadow: "0 0 20px 0 rgba(255,140,40,0.25)" },
  haloStrong: { boxShadow: "0 0 56px 8px rgba(255,140,40,0.6)" },
  restTime: { ...display(700), fontSize: 60, lineHeight: 60 },
  nextUp: {
    ...body(400),
    marginTop: 6,
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: "center",
  },
  doneText: { ...display(700), fontSize: 34, textAlign: "center" },
  bottomButton: { height: 60, borderRadius: 20, gap: 10 },
  bottomLabel: { fontSize: 17 },
  skipButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  skipLabel: { ...body(600), fontSize: 17 },
});
