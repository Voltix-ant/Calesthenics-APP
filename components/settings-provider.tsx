import { useAudioPlayer, type AudioPlayer, type AudioSource } from "expo-audio";
import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Vibration } from "react-native";

import { getSetting, setSetting } from "@/utils/settings";

// Réglages de l'appli utilisés par plusieurs écrans (Paramètres, inventaire
// §12), lus une fois au démarrage et partagés par un contexte : un écran
// déjà ouvert (l'onglet Chrono reste monté) prend tout de suite une nouvelle
// valeur. Chaque changement est enregistré dans la table `settings` : il
// survit à la fermeture de l'appli.

/** Volume des sons par défaut : le maximum, comme avant ce réglage */
const DEFAULT_SFX_VOLUME = 1;
/** Décompte par défaut avant un chrono, en secondes */
const DEFAULT_COUNTDOWN_SECONDS = 5;
export const MAX_COUNTDOWN_SECONDS = 60;
/** Repos proposés par défaut, en secondes (les valeurs d'avant ce réglage) */
const DEFAULT_REST_BETWEEN_SETS = 60;
const DEFAULT_REST_BLOCK = 90;
/** 10 minutes au plus pour un repos proposé */
export const MAX_DEFAULT_REST_SECONDS = 600;
/** Vibrations activées par défaut (1 = oui, 0 = non) */
const DEFAULT_VIBRATIONS = 1;
/** Séances par semaine pour garder la flamme du Profil */
const DEFAULT_WEEKLY_TARGET = 3;
export const MAX_WEEKLY_TARGET = 7;

type SettingsValue = {
  /**
   * Volume des sons (bips du décompte, objectif atteint, fin de repos), de
   * 0 (muet) à 1 (maximum). Il s'ajoute au bouton son on/off de chaque
   * écran : il règle la force des sons, le bouton dit s'ils sonnent.
   */
  sfxVolume: number;
  setSfxVolume: (volume: number) => void;
  /**
   * Décompte avant le chrono d'un exercice en temps (séances, tentatives),
   * et valeur proposée par l'onglet Chrono. De 0 à MAX_COUNTDOWN_SECONDS.
   */
  countdownSeconds: number;
  setCountdownSeconds: (seconds: number) => void;
  /**
   * Repos entre les séries proposé quand on ajoute un exercice à un
   * entrainement. De 0 à MAX_DEFAULT_REST_SECONDS.
   */
  restBetweenSets: number;
  setRestBetweenSets: (seconds: number) => void;
  /**
   * Durée proposée quand on ajoute un bloc « Repos » à un entrainement. De 0
   * à MAX_DEFAULT_REST_SECONDS.
   */
  restBlockSeconds: number;
  setRestBlockSeconds: (seconds: number) => void;
  /**
   * Le téléphone vibre avec les sons de séance (décompte, objectif atteint,
   * fin de repos), même quand le son de l'écran est coupé.
   */
  vibrationsEnabled: boolean;
  setVibrationsEnabled: (enabled: boolean) => void;
  /**
   * Séances d'entrainement à faire dans une semaine pour qu'elle compte dans
   * la flamme du Profil (utils/streak.ts). De 1 à MAX_WEEKLY_TARGET.
   */
  weeklyTarget: number;
  setWeeklyTarget: (sessions: number) => void;
};

const SettingsContext = createContext<SettingsValue | null>(null);

export function useSettings() {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings doit être utilisé sous <SettingsProvider>");
  }
  return value;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [sfxVolume, setSfxVolume] = useStoredNumber(
    "sfx_volume",
    DEFAULT_SFX_VOLUME,
    clampVolume,
  );
  const [countdownSeconds, setCountdownSeconds] = useStoredNumber(
    "countdown_seconds",
    DEFAULT_COUNTDOWN_SECONDS,
    clampCountdown,
  );
  const [restBetweenSets, setRestBetweenSets] = useStoredNumber(
    "rest_between_sets_seconds",
    DEFAULT_REST_BETWEEN_SETS,
    clampRest,
  );
  const [restBlockSeconds, setRestBlockSeconds] = useStoredNumber(
    "rest_block_seconds",
    DEFAULT_REST_BLOCK,
    clampRest,
  );
  const [vibrations, setVibrations] = useStoredNumber(
    "vibrations",
    DEFAULT_VIBRATIONS,
    clampFlag,
  );
  const [weeklyTarget, setWeeklyTarget] = useStoredNumber(
    "weekly_sessions_target",
    DEFAULT_WEEKLY_TARGET,
    clampWeeklyTarget,
  );

  return (
    <SettingsContext.Provider
      value={{
        sfxVolume,
        setSfxVolume,
        countdownSeconds,
        setCountdownSeconds,
        restBetweenSets,
        setRestBetweenSets,
        restBlockSeconds,
        setRestBlockSeconds,
        vibrationsEnabled: vibrations === 1,
        setVibrationsEnabled: (enabled) => setVibrations(enabled ? 1 : 0),
        weeklyTarget,
        setWeeklyTarget,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

/**
 * Réglage numérique : valeur par défaut tout de suite, remplacée par celle
 * de la base dès qu'elle est lue. Chaque changement est borné par `clamp`,
 * puis enregistré.
 */
function useStoredNumber(
  key: string,
  defaultValue: number,
  clamp: (value: number) => number,
) {
  const db = useSQLiteContext();
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    getSetting(db, key).then((stored) => {
      const parsed = parseStored(stored);
      if (parsed !== null) setValue(clamp(parsed));
    });
  }, [db, key, clamp]);

  const update = (next: number) => {
    const clamped = clamp(next);
    setValue(clamped);
    setSetting(db, key, String(clamped));
  };

  return [value, update] as const;
}

/** Nombre enregistré, ou null si absent ou illisible */
function parseStored(stored: string | null) {
  if (stored === null) return null;
  const value = Number(stored);
  return Number.isFinite(value) ? value : null;
}

function clampVolume(volume: number) {
  return Math.min(1, Math.max(0, volume));
}

function clampCountdown(seconds: number) {
  return Math.min(MAX_COUNTDOWN_SECONDS, Math.max(0, Math.round(seconds)));
}

function clampRest(seconds: number) {
  return Math.min(MAX_DEFAULT_REST_SECONDS, Math.max(0, Math.round(seconds)));
}

function clampWeeklyTarget(sessions: number) {
  return Math.min(MAX_WEEKLY_TARGET, Math.max(1, Math.round(sessions)));
}

function clampFlag(value: number) {
  return value === 0 ? 0 : 1;
}

// ---- Vibrations ----
// Sur Android, un motif alterne attente et vibration, en millisecondes
// ([attente, vibration, attente, vibration…]).
const VIBRATION_PATTERNS = {
  /** Chaque seconde de la fin du décompte (5, 4, 3, 2, 1) */
  tick: [0, 40],
  /** Fin du décompte : c'est parti */
  go: [0, 350],
  /** Objectif atteint pendant un exercice en temps */
  goal: [0, 200, 120, 200],
  /** Fin du repos */
  restEnd: [0, 400, 150, 400],
};

export type VibrationKind = keyof typeof VIBRATION_PATTERNS;

/**
 * Vibrations de séance. `vibrate` ne fait rien si elles sont coupées dans
 * les Paramètres.
 */
export function useVibration() {
  const { vibrationsEnabled } = useSettings();
  const vibrate = (kind: VibrationKind) => {
    if (vibrationsEnabled) Vibration.vibrate(VIBRATION_PATTERNS[kind]);
  };
  return { vibrationsEnabled, vibrate };
}

/**
 * Lecteur d'un son de l'appli : `useAudioPlayer`, réglé au volume choisi
 * dans les Paramètres. À utiliser pour tous les bips.
 */
export function useSfxPlayer(source: AudioSource) {
  const player = useAudioPlayer(source);
  const { sfxVolume } = useSettings();
  useEffect(() => {
    applyVolume(player, sfxVolume);
  }, [player, sfxVolume]);
  return player;
}

// Le lecteur est un objet natif qu'on règle en modifiant ses propriétés (doc
// d'expo-audio). La règle du React Compiler interdit de modifier ce qu'un
// hook renvoie, pensant à un état React : passer par une fonction le permet.
function applyVolume(player: AudioPlayer, volume: number) {
  player.volume = volume;
}
