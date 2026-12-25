import { useFocusEffect, useRouter } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/js-tabs";
import { useSQLiteContext } from "expo-sqlite";
import { Settings } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActivityCalendar } from "@/components/profile/activity-calendar";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { RecentRecords } from "@/components/profile/recent-records";
import { StatsCard } from "@/components/profile/stats-card";
import { WeekFlame } from "@/components/profile/week-flame";
import { useSettings } from "@/components/settings-provider";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { RiseOnTab } from "@/components/ui/rise-on-tab";
import { colors, display, pressed, screenTop } from "@/constants/theme";
import { loadActivity, type ActivityByDay } from "@/utils/activity";
import { loadProfile, type Profile } from "@/utils/profile";
import { loadBeatenRecords, type BeatenRecord } from "@/utils/recent-records";
import { loadStats, type Stats } from "@/utils/stats";
import {
  computeWeekStreak,
  loadSessionsByWeek,
  type SessionsByWeek,
} from "@/utils/streak";

// Onglet Profil (inventaire §11) : photo, pseudo, flamme des semaines,
// calendrier d'activité, derniers records et statistiques.
// La photo et le pseudo se règlent dans la page Paramètres (bouton ⚙).

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const tabBarHeight = useBottomTabBarHeight();
  const router = useRouter();

  const [activity, setActivity] = useState<ActivityByDay | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [records, setRecords] = useState<BeatenRecord[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [sessionsByWeek, setSessionsByWeek] = useState<SessionsByWeek | null>(
    null,
  );
  // Objectif lu à chaque rendu : la flamme suit tout de suite un changement
  // dans les Paramètres
  const { weeklyTarget } = useSettings();
  const streak = sessionsByWeek
    ? computeWeekStreak(sessionsByWeek, weeklyTarget)
    : null;

  // Recharge à chaque retour sur l'onglet (une séance a pu être faite, le
  // profil a pu changer dans les Paramètres).
  // Pas de useCallback : le React Compiler mémoïse déjà cette fonction.
  useFocusEffect(() => {
    loadActivity(db).then(setActivity);
    loadProfile(db).then(setProfile);
    loadSessionsByWeek(db).then(setSessionsByWeek);
    loadBeatenRecords(db).then(setRecords);
    loadStats(db).then(setStats);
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
        <Neu
          variant="up-sm"
          style={styles.settings}
          pressedStyle={pressed}
          onPress={() => router.push("/settings")}
          accessibilityRole="button"
          accessibilityLabel="Paramètres"
        >
          <Settings size={21} strokeWidth={2} color={colors.text} />
        </Neu>
      </View>

      <View style={styles.main}>
        <RiseOnTab style={styles.identity}>
          <ProfileAvatar photoUri={profile?.photoUri ?? null} />
          {profile?.pseudo ? (
            <GradientText style={styles.pseudo} numberOfLines={1}>
              {profile.pseudo}
            </GradientText>
          ) : (
            // Pendant la lecture de la base, la place reste réservée sans
            // afficher « Pseudo » un instant
            <Text
              style={[
                styles.pseudo,
                styles.pseudoEmpty,
                !profile && styles.hidden,
              ]}
            >
              Pseudo
            </Text>
          )}
          {streak && (
            <WeekFlame
              weeks={streak.current}
              thisWeek={streak.thisWeek}
              target={weeklyTarget}
            />
          )}
        </RiseOnTab>

        {/* Attend la lecture de la base : évite d'afficher un instant
            « Aucune séance » */}
        {activity && (
          <RiseOnTab delay={80} style={styles.activity}>
            <ActivityCalendar activity={activity} />
          </RiseOnTab>
        )}

        {records && (
          <RiseOnTab delay={120} style={styles.stretch}>
            <RecentRecords records={records} />
          </RiseOnTab>
        )}

        {stats && records && streak && (
          <RiseOnTab delay={160} style={styles.stretch}>
            <StatsCard
              stats={stats}
              recordsBeaten={records.length}
              bestStreak={streak.best}
            />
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
  hidden: { opacity: 0 },
  activity: { alignSelf: "stretch" },
  stretch: { alignSelf: "stretch" },
});
