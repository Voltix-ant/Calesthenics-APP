import { useFocusEffect } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/js-tabs";
import { useSQLiteContext } from "expo-sqlite";
import { Settings } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActivityCalendar } from "@/components/profile/activity-calendar";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { RiseOnTab } from "@/components/ui/rise-on-tab";
import { colors, display, pressed, screenTop } from "@/constants/theme";
import { loadActivity, type ActivityByDay } from "@/utils/activity";

// Onglet Profil (inventaire §11) : photo, pseudo et calendrier d'activité.
// La photo et le pseudo se régleront dans la page Paramètres, qui n'existe
// pas encore : en attendant, on affiche leurs emplacements vides.
const PHOTO_URI: string | null = null;
const PSEUDO: string | null = null;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const tabBarHeight = useBottomTabBarHeight();

  const [activity, setActivity] = useState<ActivityByDay | null>(null);

  // Recharge à chaque retour sur l'onglet (une séance a pu être faite).
  // Pas de useCallback : le React Compiler mémoïse déjà cette fonction.
  useFocusEffect(() => {
    loadActivity(db).then(setActivity);
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarHeight + 16 },
      ]}
    >
      <View style={[styles.header, { paddingTop: screenTop(48, insets.top) }]}>
        <Text style={styles.title} role="heading">
          Profil
        </Text>
        {/* Mènera aux Paramètres (pas encore créés) */}
        <Neu
          variant="up-sm"
          style={styles.settings}
          pressedStyle={pressed}
          onPress={() => {}}
          accessibilityRole="button"
          accessibilityLabel="Paramètres"
        >
          <Settings size={21} strokeWidth={2} color={colors.text} />
        </Neu>
      </View>

      <View style={styles.main}>
        <RiseOnTab style={styles.identity}>
          <ProfileAvatar photoUri={PHOTO_URI} />
          {PSEUDO ? (
            <GradientText style={styles.pseudo} numberOfLines={1}>
              {PSEUDO}
            </GradientText>
          ) : (
            <Text style={[styles.pseudo, styles.pseudoEmpty]}>Pseudo</Text>
          )}
        </RiseOnTab>

        {/* Attend la lecture de la base : évite d'afficher un instant
            « Aucune séance » */}
        {activity && (
          <RiseOnTab delay={80} style={styles.activity}>
            <ActivityCalendar activity={activity} />
          </RiseOnTab>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1 },
  header: {
    paddingRight: 20,
    paddingLeft: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: { ...display(700), fontSize: 30, lineHeight: 33 },
  settings: {
    width: 52,
    height: 44,
    borderRadius: 14,
    backgroundImage: "linear-gradient(145deg, #2A2624, #1F1C1A)",
    alignItems: "center",
    justifyContent: "center",
  },
  main: {
    alignItems: "center",
    paddingTop: 18,
    paddingHorizontal: 24,
    gap: 26,
  },
  identity: { alignItems: "center", gap: 14 },
  pseudo: {
    ...display(700),
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: 0.26,
    maxWidth: 300,
  },
  pseudoEmpty: { color: colors.textTertiary },
  activity: { alignSelf: "stretch" },
});
