import { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { gradients, shadows } from "@/constants/theme";

// Interrupteur « Feu & relief » : rail creusé qui se remplit du dégradé feu
// quand il est activé, bouton rond en relief qui glisse d'un bout à l'autre
// (mêmes matières que le curseur, components/ui/neu-slider.tsx).

const WIDTH = 52;
const HEIGHT = 30;
const THUMB = 24;
const PADDING = (HEIGHT - THUMB) / 2;
const TRAVEL = WIDTH - THUMB - PADDING * 2;

export function NeuSwitch({
  value,
  onValueChange,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, {
      duration: reducedMotion ? 0 : 180,
    });
  }, [value, reducedMotion, progress]);

  const fillStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * TRAVEL }],
  }));

  return (
    <Pressable
      style={styles.track}
      onPress={() => onValueChange(!value)}
      // Zone de toucher plus grande que le rail
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[styles.fill, fillStyle]} />
      <Animated.View style={[styles.thumb, thumbStyle]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    backgroundColor: "#1C1917",
    boxShadow: shadows.inSm,
  },
  fill: {
    ...StyleSheet.absoluteFill,
    borderRadius: HEIGHT / 2,
    backgroundImage: gradients.fire,
  },
  thumb: {
    position: "absolute",
    top: PADDING,
    left: PADDING,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundImage: "linear-gradient(145deg, #3A3431, #24201E)",
    boxShadow: shadows.upSm,
  },
});
