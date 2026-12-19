import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";

import { colors, fireStops, shadows } from "@/constants/theme";

// Photo de profil (inventaire §11) : un disque en relief, creusé au centre.
// Sans photo, le creux montre une flamme sur une braise qui respire.
// Taille de la maquette : 148 (onglet Profil) ; plus petite dans Paramètres,
// toutes les proportions suivent.

const OUTER = 148;
const INNER = 124;

export function ProfileAvatar({
  photoUri,
  size = OUTER,
}: {
  photoUri: string | null;
  size?: number;
}) {
  const inner = Math.round((size * INNER) / OUTER);
  // Ombres de la maquette trop épaisses sur un petit disque
  const small = size < 120;
  return (
    <View
      style={[
        styles.outer,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          boxShadow: small ? shadows.upSm : shadows.up,
        },
      ]}
    >
      <View
        style={[
          styles.inner,
          {
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            boxShadow: small ? shadows.inSm : shadows.in,
          },
        ]}
        role="img"
        accessibilityLabel={
          photoUri ? "Photo de profil" : "Pas de photo de profil"
        }
      >
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={{ width: inner, height: inner }}
          />
        ) : (
          <Placeholder size={inner} />
        )}
      </View>
    </View>
  );
}

function Placeholder({ size }: { size: number }) {
  const scale = size / INNER;
  const reducedMotion = useReducedMotion();
  // Braise : opacité .55 → .9 et léger grossissement, en 3,2 s aller-retour
  const ember = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    ember.set(
      withRepeat(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      ),
    );
  }, [ember, reducedMotion]);

  const emberStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.35 * ember.value,
    transform: [{ scale: 1 + 0.08 * ember.value }],
  }));

  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, emberStyle]}>
        <Svg width={size} height={size} viewBox="0 0 124 124">
          <Defs>
            <RadialGradient id="avatar-ember" cx="50%" cy="60%" r="50%">
              <Stop offset="0" stopColor={fireStops[1]} stopOpacity={0.35} />
              <Stop offset="1" stopColor={fireStops[1]} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={62} cy={70} r={46} fill="url(#avatar-ember)" />
        </Svg>
      </Animated.View>
      <Svg width={60 * scale} height={78 * scale} viewBox="24 12 52 78">
        <Defs>
          <LinearGradient id="avatar-fire" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={fireStops[0]} />
            <Stop offset="0.5" stopColor={fireStops[1]} />
            <Stop offset="1" stopColor={fireStops[2]} />
          </LinearGradient>
        </Defs>
        <Path
          d="M50 14 C60 32 74 42 74 62 C74 77 63 88 50 88 C37 88 26 77 26 62 C26 49 33 41 39 33 C40 43 44 49 48 51 C45 38 46 26 50 14 Z"
          fill="url(#avatar-fire)"
        />
        <Path
          d="M50 58 C55 64 60 68 60 75 A10 10 0 0 1 40 75 C40 69 45 64 50 58 Z"
          fill={colors.background}
          fillOpacity={0.45}
        />
      </Svg>
    </>
  );
}

const styles = StyleSheet.create({
  outer: {
    backgroundImage: "linear-gradient(145deg, #2A2624, #1D1A18)",
    alignItems: "center",
    justifyContent: "center",
  },
  inner: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
