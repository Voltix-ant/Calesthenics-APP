import { useSfxPlayer, useVibration } from "@/components/settings-provider";
import type { AudioPlayer } from "expo-audio";
import { useEffect } from "react";
import { AppState } from "react-native";

// Nombre de secondes avant la fin du décompte à partir duquel on bipe :
// un bip court à 5, 4, 3, 2, 1, puis un bip différent à 0.
// Si le décompte est plus court (ex. 3 s), on bipe à 3, 2, 1 puis 0.
// countdown.wav contient ces 6 bips : ne pas changer l'un sans l'autre.
const BEEP_FROM_SECONDS = 5;

// Un bip qui arrive avec plus de retard que ça est ignoré, on passe au
// suivant. Cas typique : l'appli était en arrière-plan (JavaScript en pause).
const MAX_LATENESS_MS = 250;

/** Secondes restantes au premier bip d'un décompte */
const firstBeepOf = (countdownMs: number) =>
  Math.min(BEEP_FROM_SECONDS, Math.floor(countdownMs / 1000));

/** Place la piste sur un bip, à l'arrêt, prête à partir sans attendre */
function cueTrack(player: AudioPlayer, secondsLeft: number) {
  const position = BEEP_FROM_SECONDS - secondsLeft;
  player.pause();
  // Se déplacer oblige le lecteur à recharger le son : seulement si besoin
  if (Math.abs(player.currentTime - position) > 0.001) player.seekTo(position);
}

// Bips du décompte avant un chrono, chacun avec une vibration si elles sont
// activées dans les Paramètres (même son coupé).
//
// Tous les bips sont dans une seule piste, espacés d'exactement 1 s, qu'on
// lance une seule fois. Relancer un petit son à chaque seconde donnait un
// rythme irrégulier : le lecteur met à chaque fois un temps différent à
// démarrer. Ici, ce temps décale toute la piste sans changer le rythme.
export function useCountdownBeeps({
  countdownStartedAt,
  countdownMs,
  enabled,
}: {
  countdownStartedAt: number | null; // null = pas de décompte en cours
  countdownMs: number;
  /** Son de l'écran activé */
  enabled: boolean;
}) {
  const player = useSfxPlayer(require("../assets/sounds/countdown.wav"));
  const { vibrationsEnabled, vibrate } = useVibration();

  // ---- Son ----
  useEffect(() => {
    // Pas de décompte : la piste attend sur son premier bip
    if (countdownStartedAt === null) {
      cueTrack(player, firstBeepOf(countdownMs));
      return;
    }
    if (!enabled) return;

    const countdownEndsAt = countdownStartedAt + countdownMs;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    // Lance la piste sur le prochain bip, à son heure exacte
    const startAtNextBeep = () => {
      let secondsLeft = firstBeepOf(countdownMs);
      const beepAt = () => countdownEndsAt - secondsLeft * 1000;
      while (Date.now() - beepAt() > MAX_LATENESS_MS) secondsLeft--;
      if (secondsLeft < 0) return; // décompte déjà fini

      cueTrack(player, secondsLeft);
      const delay = beepAt() - Date.now();
      if (delay <= 0) {
        player.play();
        return;
      }
      timeoutId = setTimeout(() => {
        // Minuteur réveillé trop tard : on vise le bip d'après
        if (Date.now() - beepAt() > MAX_LATENESS_MS) startAtNextBeep();
        else player.play();
      }, delay);
    };
    startAtNextBeep();

    // En arrière-plan, le système met la piste en pause, puis la reprendrait
    // là où elle en était, décalée du décompte : on la recale au retour
    const subscription = AppState.addEventListener("change", (state) => {
      clearTimeout(timeoutId);
      player.pause();
      if (state === "active") startAtNextBeep();
    });

    // Décompte interrompu, son coupé, écran quitté
    return () => {
      clearTimeout(timeoutId);
      subscription.remove();
      try {
        player.pause();
      } catch {
        // Écran quitté : le lecteur est déjà libéré, donc déjà arrêté
      }
    };
  }, [countdownStartedAt, countdownMs, enabled, player]);

  // ---- Vibrations ----
  // Un minuteur par bip, à son heure exacte
  useEffect(() => {
    if (countdownStartedAt === null || !vibrationsEnabled) return;

    const countdownEndsAt = countdownStartedAt + countdownMs;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    for (let left = firstBeepOf(countdownMs); left >= 0; left--) {
      const beepAt = countdownEndsAt - left * 1000;
      const delay = beepAt - Date.now();
      if (delay < -MAX_LATENESS_MS) continue;
      timeouts.push(
        setTimeout(
          () => {
            if (Date.now() - beepAt > MAX_LATENESS_MS) return;
            vibrate(left === 0 ? "go" : "tick");
          },
          Math.max(0, delay),
        ),
      );
    }
    return () => timeouts.forEach(clearTimeout);
  }, [countdownStartedAt, countdownMs, vibrationsEnabled, vibrate]);
}
