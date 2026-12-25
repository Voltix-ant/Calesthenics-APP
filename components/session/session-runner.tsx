import { KeyboardAvoidingContainer } from "@/components/keyboard-avoiding-container";
import { ExercisePhaseView } from "@/components/session/exercise-phase";
import { ReviewPhaseView } from "@/components/session/review-phase";
import {
  useSettings,
  useSfxPlayer,
  useVibration,
} from "@/components/settings-provider";
import { SessionRecap } from "@/components/session/session-recap";
import { SessionTopBar } from "@/components/session/session-top-bar";
import { useDialog } from "@/components/ui/dialog";
import { colors, gradients } from "@/constants/theme";
import { useCountdownBeeps } from "@/hooks/use-countdown-beeps";
import type { SessionStep } from "@/types/session";
import { loadToColumns, type SetLoad } from "@/utils/load";
import { setAudioModeAsync } from "expo-audio";
import { Stack, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AppState, BackHandler, StyleSheet, View } from "react-native";

// ---- La séance elle-même (steps est garanti non vide) ----
// Sert aux séances d'un workout et aux tentatives (une seule série, sans
// workout : workoutId à null).

export function SessionRunner({
  workoutId,
  steps,
}: {
  workoutId: number | null;
  steps: SessionStep[];
}) {
  const router = useRouter();
  const db = useSQLiteContext();
  const showDialog = useDialog();
  const isAttempt = workoutId === null;
  // Décompte avant le chrono d'un exercice "temps", réglé dans les Paramètres
  const { countdownSeconds } = useSettings();
  const countdownMs = countdownSeconds * 1000;

  // ---- State de la séance ----
  const [currentIndex, setCurrentIndex] = useState(0);
  const [screenPhase, setScreenPhase] = useState<
    "exercise" | "review" | "recap"
  >("exercise");
  const [isSaving, setIsSaving] = useState(false);
  // Valeur et charge réalisées, par index de série dans `steps`
  const [performedValues, setPerformedValues] = useState<
    Record<number, number>
  >({});
  const [performedLoads, setPerformedLoads] = useState<Record<number, SetLoad>>(
    {},
  );
  const [reviewValue, setReviewValue] = useState(0);
  const [reviewLoad, setReviewLoad] = useState<SetLoad>(steps[0].targetLoad);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // ---- Chronos : basés sur l'horloge du téléphone ----
  // Au lieu de compter les secondes qui passent (ce qui s'arrête quand l'appli
  // est en arrière-plan), on mémorise l'heure de début de chaque chrono et on
  // calcule le temps écoulé à partir de l'heure actuelle ("now").
  //
  // `useState(() => Date.now())` : la fonction n'est appelée qu'au tout premier
  // rendu (initialisation "paresseuse"). Écrire `useState(Date.now())` appellerait
  // Date.now() à chaque rendu pour rien, ce que le React Compiler refuse.
  const [now, setNow] = useState(() => Date.now());
  const [sessionStartedAt] = useState(() => Date.now());
  // Arrivée sur le récap : fin de la séance pour sa durée (le temps passé à
  // relire le récap ne compte pas)
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [countdownStartedAt, setCountdownStartedAt] = useState<number | null>(
    null,
  );
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);

  // Valeurs dérivées : recalculées à chaque rendu, pas stockées dans le state.
  // La phase de l'exercice "temps" se déduit de l'heure de début du décompte :
  // rien lancé -> "idle", décompte pas fini -> "countdown", sinon -> "timing".
  // Le chrono démarre donc exactement à la fin du décompte (durée des Paramètres).
  const exercisePhase: "idle" | "countdown" | "timing" =
    countdownStartedAt === null
      ? "idle"
      : now - countdownStartedAt < countdownMs
        ? "countdown"
        : "timing";
  const timingStartedAt =
    countdownStartedAt === null ? null : countdownStartedAt + countdownMs;
  const elapsedSeconds =
    exercisePhase === "timing" && timingStartedAt !== null
      ? Math.floor((now - timingStartedAt) / 1000)
      : 0;
  const restRemaining =
    restEndsAt === null ? 0 : Math.max(0, Math.ceil((restEndsAt - now) / 1000));

  // ---- Étape courante (toujours définie : steps est non vide et on ne
  // dépasse jamais la dernière étape) ----
  const step = steps[currentIndex];
  const isLastStep = currentIndex === steps.length - 1;

  // ---- Sons ----
  // Bips du décompte : un par seconde à partir de 5, puis un bip différent à 0
  useCountdownBeeps({
    countdownStartedAt,
    countdownMs,
    enabled: soundEnabled,
  });
  const targetReachedPlayer = useSfxPlayer(
    require("../../assets/sounds/target-reached.mp3"),
  );
  const restEndPlayer = useSfxPlayer(
    require("../../assets/sounds/rest-end.wav"),
  );
  // Vibrations (Paramètres) : avec chaque son, même son coupé
  const { vibrate } = useVibration();

  // ---- Mode audio : les bips se superposent à la musique sans la couper ----
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
    });
  }, []);

  // ---- Horloge commune : met à jour "now" 10 fois par seconde ----
  // Elle sert à la logique (changements de phase, bips). Les chiffres affichés
  // ont chacun leur propre horloge, calée sur les images (hooks/use-second-cycle).
  // + resynchronisation immédiate quand on revient sur l'appli
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 100);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(Date.now());
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  // ---- Bips : chacun ne doit sonner qu'une fois par série ----
  // Un ref (contrairement au state) garde une valeur entre les rendus sans en
  // provoquer de nouveau : parfait pour un simple drapeau "déjà joué".
  // Grâce à lui, les effets ci-dessous peuvent lister toutes leurs dépendances
  // sans risquer de rejouer le son (ex. si on coupe/remet le son au mauvais moment).
  const targetBeepPlayedRef = useRef(false);
  const restBeepPlayedRef = useRef(false);

  // ---- Son : objectif atteint pendant un exercice "temps" ----
  // ">=" plutôt que "===" : si l'appli était en arrière-plan au moment exact
  // où l'objectif a été atteint, le bip sonne au retour au lieu d'être perdu.
  useEffect(() => {
    if (exercisePhase !== "timing") return;
    if (targetBeepPlayedRef.current) return;
    if (elapsedSeconds >= step.targetValue) {
      targetBeepPlayedRef.current = true;
      if (soundEnabled) {
        targetReachedPlayer.seekTo(0);
        targetReachedPlayer.play();
      }
      vibrate("goal");
    }
  }, [
    elapsedSeconds,
    exercisePhase,
    step,
    soundEnabled,
    targetReachedPlayer,
    vibrate,
  ]);

  // ---- Son : fin du repos ----
  useEffect(() => {
    if (screenPhase !== "review" || isLastStep) return;
    if (restBeepPlayedRef.current) return;
    if (step.restAfterSeconds > 0 && restRemaining === 0) {
      restBeepPlayedRef.current = true;
      if (soundEnabled) {
        restEndPlayer.seekTo(0);
        restEndPlayer.play();
      }
      vibrate("restEnd");
    }
  }, [
    restRemaining,
    screenPhase,
    isLastStep,
    step,
    soundEnabled,
    restEndPlayer,
    vibrate,
  ]);

  // ---- Actions ----

  const handleStartTimer = () => {
    targetBeepPlayedRef.current = false;
    const t = Date.now();
    setNow(t);
    setCountdownStartedAt(t);
  };

  const enterReview = (achievedValue: number) => {
    const t = Date.now();
    setNow(t);
    restBeepPlayedRef.current = false;
    setPerformedValues((prev) => ({ ...prev, [currentIndex]: achievedValue }));
    setReviewValue(achievedValue);
    // La charge réalisée part de la charge prévue
    setReviewLoad(step.targetLoad);
    // Arrête le chrono : sans heure de départ, la phase redevient "idle" et le
    // bip "objectif atteint" ne peut plus sonner pendant le repos
    setCountdownStartedAt(null);
    setRestEndsAt(t + step.restAfterSeconds * 1000);
    setScreenPhase("review");
  };

  const handleFinishReps = () => enterReview(step.targetValue);

  const handleFinishTimer = () => {
    // On recalcule avec l'heure exacte plutôt que d'utiliser "elapsedSeconds",
    // qui peut avoir jusqu'à 100 ms de retard
    const seconds =
      timingStartedAt !== null
        ? Math.floor((Date.now() - timingStartedAt) / 1000)
        : 0;
    enterReview(seconds);
  };

  const adjustReviewValue = (delta: number) => {
    setReviewValue((v) => Math.max(0, v + delta));
  };

  // Valide la valeur et la charge de la série en cours de révision
  const commitReview = () => {
    setPerformedValues((prev) => ({ ...prev, [currentIndex]: reviewValue }));
    setPerformedLoads((prev) => ({ ...prev, [currentIndex]: reviewLoad }));
  };

  const proceedToNext = () => {
    commitReview();
    setCurrentIndex((i) => i + 1);
    setScreenPhase("exercise");
    setCountdownStartedAt(null);
    setRestEndsAt(null);
  };

  const saveSession = async (
    finalValues: Record<number, number>,
    finalLoads: Record<number, SetLoad>,
    endedAt: number,
  ) => {
    const durationSeconds = Math.max(
      0,
      Math.round((endedAt - sessionStartedAt) / 1000),
    );
    await db.withTransactionAsync(async () => {
      const sessionResult = await db.runAsync(
        "INSERT INTO sessions (workout_id, duration_seconds) VALUES (?, ?)",
        workoutId,
        durationSeconds,
      );
      const sessionId = sessionResult.lastInsertRowId;

      for (let i = 0; i < steps.length; i++) {
        const value = finalValues[i];
        if (value === undefined) continue;
        const [loadKg, bandId] = loadToColumns(
          steps[i].loadType,
          finalLoads[i] ?? steps[i].targetLoad,
        );
        await db.runAsync(
          `INSERT INTO session_performances
             (session_id, block_id, exercise_id, set_number, actual_value, load_kg, band_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          sessionId,
          steps[i].blockId,
          steps[i].exerciseId,
          steps[i].setNumber,
          value,
          loadKg,
          bandId,
        );
      }
    });
  };

  // Après la dernière série : on valide sa valeur et on affiche le récap
  const goToRecap = () => {
    commitReview();
    setFinishedAt(Date.now());
    setRestEndsAt(null);
    setScreenPhase("recap");
  };

  const changeRecapValue = (stepIndex: number, value: number) => {
    setPerformedValues((prev) => ({
      ...prev,
      [stepIndex]: Math.max(0, value),
    }));
  };

  const changeRecapLoad = (stepIndex: number, load: SetLoad) => {
    setPerformedLoads((prev) => ({ ...prev, [stepIndex]: load }));
  };

  const handleFinishSession = async () => {
    if (isSaving) return; // évite un double enregistrement si on appuie deux fois
    setIsSaving(true);
    try {
      await saveSession(
        performedValues,
        performedLoads,
        finishedAt ?? Date.now(),
      );
    } catch {
      setIsSaving(false);
      showDialog({
        title: "Erreur",
        message: isAttempt
          ? "La tentative n'a pas pu être enregistrée."
          : "La séance n'a pas pu être enregistrée.",
      });
      return;
    }
    showDialog({
      title: isAttempt ? "Tentative enregistrée !" : "Séance enregistrée !",
      message: "Bien joué 💪",
      buttons: [{ text: "OK", onPress: () => router.back() }],
    });
  };

  const handleAbort = () => {
    const hasAnyProgress = currentIndex > 0 || screenPhase !== "exercise";

    if (!hasAnyProgress) {
      router.back();
      return;
    }

    showDialog({
      title: isAttempt ? "Arrêter la tentative ?" : "Arrêter l'entrainement ?",
      message: isAttempt
        ? "Si tu enregistres, la tentative sera gardée avec la valeur saisie. Si tu quittes sans sauvegarder, elle ne sera pas conservée."
        : "Si tu enregistres, les séries restantes prendront les valeurs par défaut (dernière performance ou objectif si première fois). Si tu quittes sans sauvegarder, rien de cette séance ne sera conservé.",
      buttons: [
        { text: "Annuler", style: "cancel" },
        {
          text: "Arrêter et enregistrer",
          style: "default",
          onPress: async () => {
            const finalValues: Record<number, number> = {};
            const finalLoads: Record<number, SetLoad> = {};
            const inReview = screenPhase === "review";
            for (let i = 0; i < steps.length; i++) {
              if (i === currentIndex && inReview) {
                finalValues[i] = reviewValue;
                finalLoads[i] = reviewLoad;
              } else {
                finalValues[i] = performedValues[i] ?? steps[i].targetValue;
                finalLoads[i] = performedLoads[i] ?? steps[i].targetLoad;
              }
            }
            try {
              await saveSession(finalValues, finalLoads, Date.now());
            } catch {
              showDialog({
                title: "Erreur",
                message: "La séance n'a pas pu être enregistrée.",
              });
              return;
            }
            router.back();
          },
        },
        {
          // Quitte tout de suite : aucune séance n'est créée, les valeurs
          // des séries déjà faites sont simplement oubliées avec l'écran
          text: "Quitter sans sauvegarder",
          style: "destructive",
          onPress: () => router.back(),
        },
      ],
    });
  };

  // ---- Bouton (ou geste) « retour » d'Android ----
  // Par défaut, il ferme l'écran tout de suite : la séance en cours serait
  // perdue sans prévenir. On le détourne vers le même chemin que la croix
  // (confirmation dès qu'une série est commencée).
  //
  // useEffectEvent : `onBackPress` lit toujours les valeurs à jour de la
  // séance (étape, phase…), sans que l'effet ait besoin de se réabonner à
  // chaque changement. L'écouteur n'est donc posé qu'une fois.
  // Les feuilles et boîtes de dialogue ouvertes (des Modal) reçoivent le
  // retour avant lui : elles se ferment d'abord, comme avant.
  const onBackPress = useEffectEvent(() => {
    // Pendant l'enregistrement final, on ne propose pas de tout arrêter
    if (!isSaving) handleAbort();
    return true; // « géré » : React Navigation ne ferme pas l'écran
  });
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, []);

  // ---- Rendu ----

  const completedSteps =
    screenPhase === "exercise" ? currentIndex : currentIndex + 1;
  const progressPercent = Math.round((completedSteps / steps.length) * 100);

  // Lueur orangée en bas de l'écran pendant l'exercice, recentrée derrière
  // le décompte ; aucun fond particulier pendant le repos et le récap.
  const backgroundGlow =
    screenPhase !== "exercise"
      ? undefined
      : exercisePhase === "countdown" && step.exerciseType === "time"
        ? gradients.countdownGlow
        : gradients.sessionGlow;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.container, { backgroundImage: backgroundGlow }]}>
        <SessionTopBar
          startedAt={sessionStartedAt}
          progressPercent={progressPercent}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((v) => !v)}
          onAbort={handleAbort}
        />

        <KeyboardAvoidingContainer>
          {screenPhase === "exercise" && (
            <ExercisePhaseView
              step={step}
              exercisePhase={exercisePhase}
              countdownStartedAt={countdownStartedAt}
              countdownSeconds={countdownSeconds}
              onStartTimer={handleStartTimer}
              onFinishReps={handleFinishReps}
              onFinishTimer={handleFinishTimer}
            />
          )}
          {screenPhase === "review" && (
            <ReviewPhaseView
              step={step}
              reviewValue={reviewValue}
              onChangeReviewValue={setReviewValue}
              onAdjustReviewValue={adjustReviewValue}
              reviewLoad={reviewLoad}
              onChangeReviewLoad={setReviewLoad}
              restEndsAt={restEndsAt}
              isLastStep={isLastStep}
              nextStep={isLastStep ? null : steps[currentIndex + 1]}
              onContinue={proceedToNext}
              onGoToRecap={goToRecap}
              doneText={
                isAttempt ? "Tentative terminée !" : "Séance terminée !"
              }
              previousLabel={isAttempt ? "Record à battre" : "La dernière fois"}
            />
          )}
          {screenPhase === "recap" && (
            <SessionRecap
              steps={steps}
              values={performedValues}
              loads={performedLoads}
              onChangeValue={changeRecapValue}
              onChangeLoad={changeRecapLoad}
              onSave={handleFinishSession}
              isSaving={isSaving}
              title={isAttempt ? "Récap de la tentative" : "Récap de la séance"}
            />
          )}
        </KeyboardAvoidingContainer>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
