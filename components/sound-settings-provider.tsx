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

// Volume des sons de l'appli (bips du décompte, objectif atteint, fin de
// repos), réglé dans Paramètres › Général. Partagé par un contexte : un
// écran déjà ouvert (l'onglet Chrono reste monté) prend tout de suite le
// nouveau volume.
//
// Ce volume s'ajoute au bouton son on/off de chaque écran : il règle la
// force des sons, le bouton dit s'ils sonnent.

/** Volume par défaut : le maximum, comme avant l'existence du réglage */
const DEFAULT_VOLUME = 1;

type SoundSettingsValue = {
  /** De 0 (muet) à 1 (maximum) */
  volume: number;
  setVolume: (volume: number) => void;
};

const SoundSettingsContext = createContext<SoundSettingsValue | null>(null);

export function useSoundSettings() {
  const value = useContext(SoundSettingsContext);
  if (!value) {
    throw new Error(
      "useSoundSettings doit être utilisé sous <SoundSettingsProvider>",
    );
  }
  return value;
}

export function SoundSettingsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);

  useEffect(() => {
    getSetting(db, "sfx_volume").then((stored) => {
      const parsed = stored === null ? NaN : Number(stored);
      if (Number.isFinite(parsed)) setVolumeState(clampVolume(parsed));
    });
  }, [db]);

  const setVolume = (next: number) => {
    const clamped = clampVolume(next);
    setVolumeState(clamped);
    setSetting(db, "sfx_volume", String(clamped));
  };

  return (
    <SoundSettingsContext.Provider value={{ volume, setVolume }}>
      {children}
    </SoundSettingsContext.Provider>
  );
}

function clampVolume(volume: number) {
  return Math.min(1, Math.max(0, volume));
}

/**
 * Lecteur d'un son de l'appli : `useAudioPlayer`, réglé au volume choisi
 * dans les Paramètres. À utiliser pour tous les bips.
 */
export function useSfxPlayer(source: AudioSource) {
  const player = useAudioPlayer(source);
  const { volume } = useSoundSettings();
  useEffect(() => {
    applyVolume(player, volume);
  }, [player, volume]);
  return player;
}

// Le lecteur est un objet natif qu'on règle en modifiant ses propriétés (doc
// d'expo-audio). La règle du React Compiler interdit de modifier ce qu'un
// hook renvoie, pensant à un état React : passer par une fonction le permet.
function applyVolume(player: AudioPlayer, volume: number) {
  player.volume = volume;
}
