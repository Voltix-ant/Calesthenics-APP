import { launchImageLibraryAsync } from "expo-image-picker";
import { Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Check, ImagePlus, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { useDialog } from "@/components/ui/dialog";
import { Neu } from "@/components/ui/neu";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { ScreenHeader } from "@/components/ui/screen-header";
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
// Tout s'enregistre tout seul, sans bouton « Enregistrer » : la photo dès
// qu'elle est choisie, le pseudo peu après la dernière frappe.

/** Délai sans frappe avant d'enregistrer le pseudo */
const PSEUDO_SAVE_DELAY = 600;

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
        message: "Impossible d'utiliser cette image. Essaie avec une autre.",
      });
    } finally {
      setPickingPhoto(false);
    }
  };

  const confirmRemovePhoto = () => {
    showDialog({
      title: "Retirer la photo ?",
      message: "Ton profil affichera de nouveau la flamme.",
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
                    <ImagePlus size={19} strokeWidth={2} color={colors.text} />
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
                      <Text style={[styles.photoButtonText, styles.removeText]}>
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
                    <View style={styles.saved} accessibilityLiveRegion="polite">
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
  savedText: { ...body(500), fontSize: 12, color: colors.textTertiary },
  pseudoField: { height: 56, paddingHorizontal: 18, borderRadius: 18 },
  pseudoInput: { ...body(600), fontSize: 17 },
});
