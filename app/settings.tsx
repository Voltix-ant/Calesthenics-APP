import { setAudioModeAsync } from "expo-audio";
import { launchImageLibraryAsync } from "expo-image-picker";
import { Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Check,
  ImagePlus,
  Trash2,
  Vibrate,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { ArchivesSection } from "@/components/settings/archives-section";
import { DataSection } from "@/components/settings/data-section";
import {
  useSettings,
  useSfxPlayer,
  useVibration,
} from "@/components/settings-provider";
import { useDialog } from "@/components/ui/dialog";
import { Neu } from "@/components/ui/neu";
import { NeuSlider } from "@/components/ui/neu-slider";
import { NeuSwitch } from "@/components/ui/neu-switch";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Stepper } from "@/components/ui/stepper";
import {
  body,
  colors,
  display,
  em,
  gradients,
  pressed,
} from "@/constants/theme";
import {
  loadProfile,
  PSEUDO_MAX_LENGTH,
  removeProfilePhoto,
  saveProfilePhoto,
  savePseudo,
} from "@/utils/profile";

// Page Paramètres (inventaire §12), ouverte par le bouton ⚙ du Profil.
// Tout s'enregistre tout seul, sans bouton « Enregistrer » : le volume au
// lâcher du curseur, le décompte à chaque changement, la photo dès qu'elle
// est choisie, le pseudo peu après la dernière frappe.

/** Délai sans frappe avant d'enregistrer le pseudo */
const PSEUDO_SAVE_DELAY = 600;
/** Écart des boutons − / + des repos, en secondes */
const REST_STEP = 5;

/**
 * Repos après un appui sur − / + : passe au multiple de 5 voisin (62 → 65
 * ou 60), pour retomber vite sur des valeurs rondes après une saisie.
 */
const stepRest = (value: number, delta: number) =>
  delta > 0
    ? Math.floor(value / REST_STEP) * REST_STEP + REST_STEP
    : Math.ceil(value / REST_STEP) * REST_STEP - REST_STEP;

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const showDialog = useDialog();

  // Rien n'est affiché avant la lecture de la base : un champ vide un
  // instant pourrait être pris pour un pseudo effacé
  const [loaded, setLoaded] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [pseudo, setPseudo] = useState("");
  const [pseudoSaved, setPseudoSaved] = useState(false);
  const [pickingPhoto, setPickingPhoto] = useState(false);

  // ---- Volume des sons ----
  const {
    sfxVolume: volume,
    setSfxVolume: setVolume,
    countdownSeconds,
    setCountdownSeconds,
    restBetweenSets,
    setRestBetweenSets,
    restBlockSeconds,
    setRestBlockSeconds,
    vibrationsEnabled,
    setVibrationsEnabled,
    weeklyTarget,
    setWeeklyTarget,
  } = useSettings();
  const { vibrate } = useVibration();
  // Valeur pendant le glissement (null : pas de glissement en cours). Le
  // volume n'est enregistré et appliqué qu'au lâcher du curseur.
  const [draftVolume, setDraftVolume] = useState<number | null>(null);
  const shownVolume = draftVolume ?? volume;
  const volumePercent = Math.round(shownVolume * 100);
  const VolumeIcon =
    shownVolume === 0 ? VolumeX : shownVolume < 0.5 ? Volume1 : Volume2;
  // Bip d'essai joué au lâcher, au nouveau volume
  const previewPlayer = useSfxPlayer(
    require("../assets/sounds/countdown-end.wav"),
  );
  const [previewCount, setPreviewCount] = useState(0);

  // Le bip d'essai se superpose à la musique sans la couper, comme en séance
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
    });
  }, []);

  // Joué après le rendu qui suit le lâcher : le lecteur a déjà reçu le
  // nouveau volume (son effet, dans useSfxPlayer, passe avant celui-ci)
  useEffect(() => {
    if (previewCount === 0) return;
    previewPlayer.seekTo(0);
    previewPlayer.play();
  }, [previewCount, previewPlayer]);

  const commitVolume = (next: number) => {
    setDraftVolume(null);
    setVolume(next);
    if (next > 0) setPreviewCount((count) => count + 1);
  };

  // ---- Vibrations ----
  // Vibration d'essai à l'activation (`vibrate` lit encore l'ancien
  // réglage, coupé : on passe par l'effet qui suit le nouveau rendu)
  const [vibrationPreview, setVibrationPreview] = useState(0);
  useEffect(() => {
    if (vibrationPreview > 0) vibrate("go");
  }, [vibrationPreview, vibrate]);

  const toggleVibrations = (enabled: boolean) => {
    setVibrationsEnabled(enabled);
    if (enabled) setVibrationPreview((count) => count + 1);
  };

  // ---- Profil ----
  // Pseudo tapé mais pas encore enregistré (null : rien en attente)
  const pendingPseudo = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadProfile(db).then((profile) => {
      setPhotoUri(profile.photoUri);
      setPseudo(profile.pseudo ?? "");
      setLoaded(true);
    });
    // En quittant la page avant la fin du délai : on enregistre tout de suite
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (pendingPseudo.current !== null) {
        savePseudo(db, pendingPseudo.current);
        pendingPseudo.current = null;
      }
    };
  }, [db]);

  const savePendingPseudo = async () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const text = pendingPseudo.current;
    if (text === null) return;
    pendingPseudo.current = null;
    await savePseudo(db, text);
    // Une frappe a pu arriver pendant l'enregistrement : on attend la suivante
    if (pendingPseudo.current === null) setPseudoSaved(true);
  };

  const changePseudo = (text: string) => {
    setPseudo(text);
    setPseudoSaved(false);
    pendingPseudo.current = text;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(savePendingPseudo, PSEUDO_SAVE_DELAY);
  };

  const pickPhoto = async () => {
    if (pickingPhoto) return;
    setPickingPhoto(true);
    try {
      // Sélecteur de photos du système, puis recadrage carré
      const result = await launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled) return;
      setPhotoUri(await saveProfilePhoto(db, result.assets[0].uri));
    } catch (error) {
      console.warn("Photo de profil non enregistrée :", error);
      showDialog({
        title: "Photo non enregistrée",
        message: "Essaie avec une autre image.",
      });
    } finally {
      setPickingPhoto(false);
    }
  };

  const confirmRemovePhoto = () => {
    showDialog({
      title: "Retirer la photo ?",
      buttons: [
        {
          text: "Retirer",
          style: "destructive",
          onPress: async () => {
            await removeProfilePhoto(db);
            setPhotoUri(null);
          },
        },
        { text: "Annuler", style: "cancel" },
      ],
    });
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Paramètres" />

      <ScrollView
        // Sans ça, avec le clavier ouvert, le 1er appui sur un bouton ne
        // ferait que fermer le clavier
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 36 + insets.bottom },
        ]}
      >
        {loaded && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle} role="heading">
                Général
              </Text>

              <Neu variant="up" style={styles.card}>
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <View style={styles.volumeLabel}>
                      <VolumeIcon
                        size={18}
                        strokeWidth={2}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.label}>Volume des sons</Text>
                    </View>
                    <Text style={styles.volumeValue}>
                      {volumePercent === 0 ? "Coupé" : `${volumePercent} %`}
                    </Text>
                  </View>
                  <NeuSlider
                    value={shownVolume}
                    step={0.05}
                    onValueChange={setDraftVolume}
                    onSlidingComplete={commitVolume}
                    accessibilityLabel="Volume des sons"
                    valueText={
                      volumePercent === 0 ? "Coupé" : `${volumePercent} %`
                    }
                  />
                </View>

                <View style={styles.labelRow}>
                  <View style={styles.volumeLabel}>
                    <Vibrate
                      size={18}
                      strokeWidth={2}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.label}>Vibrations</Text>
                  </View>
                  <NeuSwitch
                    value={vibrationsEnabled}
                    onValueChange={toggleVibrations}
                    accessibilityLabel="Vibrations"
                  />
                </View>
              </Neu>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle} role="heading">
                Séances
              </Text>

              <Neu variant="up" style={styles.card}>
                {/* Flamme du Profil */}
                <View style={styles.field}>
                  <Text style={styles.label}>Séances par semaine</Text>
                  <Stepper
                    compact
                    value={weeklyTarget}
                    onChange={setWeeklyTarget}
                    onAdjust={(delta) => setWeeklyTarget(weeklyTarget + delta)}
                    accessibilityLabel="Séances par semaine"
                  />
                  <Text style={styles.hint}>Pour garder ta flamme.</Text>
                </View>

                {/* Enregistré à chaque changement (bouton ou frappe) */}
                <View style={styles.field}>
                  <Text style={styles.label}>Décompte avant un chrono</Text>
                  <View style={styles.stepperRow}>
                    <Stepper
                      compact
                      value={countdownSeconds}
                      onChange={setCountdownSeconds}
                      onAdjust={(delta) =>
                        setCountdownSeconds(countdownSeconds + delta)
                      }
                      accessibilityLabel="Décompte avant un chrono, en secondes"
                    />
                    <Text style={styles.unit}>s</Text>
                  </View>
                  <Text style={styles.hint}>
                    Aussi la valeur de départ du Chrono.
                  </Text>
                </View>

                {/* Repos proposés à la création d'un bloc */}
                <View style={styles.field}>
                  <Text style={styles.label}>Repos entre les séries</Text>
                  <View style={styles.stepperRow}>
                    <Stepper
                      compact
                      step={REST_STEP}
                      value={restBetweenSets}
                      onChange={setRestBetweenSets}
                      onAdjust={(delta) =>
                        setRestBetweenSets(stepRest(restBetweenSets, delta))
                      }
                      accessibilityLabel="Repos entre les séries, en secondes"
                    />
                    <Text style={styles.unit}>s</Text>
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Durée d'un bloc repos</Text>
                  <View style={styles.stepperRow}>
                    <Stepper
                      compact
                      step={REST_STEP}
                      value={restBlockSeconds}
                      onChange={setRestBlockSeconds}
                      onAdjust={(delta) =>
                        setRestBlockSeconds(stepRest(restBlockSeconds, delta))
                      }
                      accessibilityLabel="Durée d'un bloc repos, en secondes"
                    />
                    <Text style={styles.unit}>s</Text>
                  </View>
                  <Text style={styles.hint}>
                    Pour les nouveaux blocs d'un entrainement.
                  </Text>
                </View>
              </Neu>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle} role="heading">
                Profil
              </Text>

              <Neu variant="up" style={styles.card}>
                {/* Photo */}
                <View style={styles.photoRow}>
                  <ProfileAvatar photoUri={photoUri} size={104} />
                  <View style={styles.photoActions}>
                    <Neu
                      variant="up-sm"
                      style={styles.photoButton}
                      pressedStyle={pressed}
                      onPress={pickPhoto}
                      disabled={pickingPhoto}
                      accessibilityRole="button"
                    >
                      <ImagePlus
                        size={19}
                        strokeWidth={2}
                        color={colors.text}
                      />
                      <Text style={styles.photoButtonText}>
                        {photoUri ? "Changer la photo" : "Choisir une photo"}
                      </Text>
                    </Neu>
                    {photoUri && (
                      <Neu
                        variant="up-sm"
                        style={styles.photoButton}
                        pressedStyle={pressed}
                        onPress={confirmRemovePhoto}
                        accessibilityRole="button"
                      >
                        <Trash2
                          size={18}
                          strokeWidth={2}
                          color={colors.textSecondary}
                        />
                        <Text
                          style={[styles.photoButtonText, styles.removeText]}
                        >
                          Retirer
                        </Text>
                      </Neu>
                    )}
                  </View>
                </View>

                {/* Pseudo */}
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <Text style={styles.label}>Pseudo</Text>
                    {pseudoSaved && (
                      <View
                        style={styles.saved}
                        accessibilityLiveRegion="polite"
                      >
                        <Check
                          size={14}
                          strokeWidth={2.5}
                          color={colors.textTertiary}
                        />
                        <Text style={styles.savedText}>Enregistré</Text>
                      </View>
                    )}
                  </View>
                  <NeuTextInput
                    containerStyle={styles.pseudoField}
                    style={styles.pseudoInput}
                    value={pseudo}
                    onChangeText={changePseudo}
                    onBlur={savePendingPseudo}
                    onSubmitEditing={savePendingPseudo}
                    placeholder="Ton pseudo"
                    maxLength={PSEUDO_MAX_LENGTH}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    accessibilityLabel="Pseudo"
                  />
                </View>
              </Neu>
            </View>

            <ArchivesSection />

            <DataSection />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingTop: 8, paddingHorizontal: 24, gap: 28 },

  section: { gap: 12 },
  sectionTitle: { ...display(700), fontSize: 18, paddingHorizontal: 4 },
  card: {
    borderRadius: 24,
    backgroundImage: gradients.card,
    padding: 18,
    gap: 22,
  },

  photoRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  photoActions: { flex: 1, gap: 12 },
  photoButton: {
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundImage: "linear-gradient(145deg, #2A2624, #1F1C1A)",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  photoButtonText: { ...body(600), fontSize: 15, flexShrink: 1 },
  removeText: { color: colors.textSecondary },

  field: { gap: 10 },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    ...body(600),
    fontSize: 12,
    letterSpacing: em(0.12, 12),
    textTransform: "uppercase",
    color: colors.textSecondary,
  },
  saved: { flexDirection: "row", alignItems: "center", gap: 4 },
  volumeLabel: { flexDirection: "row", alignItems: "center", gap: 8 },
  volumeValue: { ...display(700), fontSize: 15, color: colors.text },
  hint: { ...body(400), fontSize: 13, color: colors.textTertiary },
  stepperRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  unit: { ...display(700), fontSize: 17, color: colors.textSecondary },
  savedText: { ...body(500), fontSize: 12, color: colors.textTertiary },
  pseudoField: { height: 56, paddingHorizontal: 18, borderRadius: 18 },
  pseudoInput: { ...body(600), fontSize: 17 },
});
