import { useAudioPlayer, type AudioPlayer, type AudioSource } from "expo-audio";
import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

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
  const db = useSQLiteContext();
  const [sfxVolume, setSfxVolumeState] = useState(DEFAULT_SFX_VOLUME);
  const [countdownSeconds, setCountdownSecondsState] = useState(
    DEFAULT_COUNTDOWN_SECONDS,
  );

  useEffect(() => {
    getSetting(db, "sfx_volume").then((stored) => {
      const volume = parseStored(stored);
      if (volume !== null) setSfxVolumeState(clampVolume(volume));
    });
    getSetting(db, "countdown_seconds").then((stored) => {
      const seconds = parseStored(stored);
      if (seconds !== null) setCountdownSecondsState(clampCountdown(seconds));
    });
  }, [db]);

  const setSfxVolume = (volume: number) => {
    const clamped = clampVolume(volume);
    setSfxVolumeState(clamped);
    setSetting(db, "sfx_volume", String(clamped));
  };

  const setCountdownSeconds = (seconds: number) => {
    const clamped = clampCountdown(seconds);
    setCountdownSecondsState(clamped);
    setSetting(db, "countdown_seconds", String(clamped));
  };

  return (
    <SettingsContext.Provider
      value={{ sfxVolume, setSfxVolume, countdownSeconds, setCountdownSeconds }}
    >
      {children}
    </SettingsContext.Provider>
  );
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
