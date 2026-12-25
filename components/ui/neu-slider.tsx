import { useRef, useState } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";

import { gradients, shadows } from "@/constants/theme";

// Curseur « Feu & relief » : rail creusé, partie remplie en dégradé feu,
// bouton rond en relief.
//
// Fait avec le système de toucher de React Native (props onResponder…),
// sans bibliothèque. On fait glisser le bouton ou on touche le rail : la
// valeur va directement à l'endroit touché.

const THUMB = 28;
const TRACK = 12;

type NeuSliderProps = {
  /** De 0 à 1 */
  value: number;
  /** Écart entre deux valeurs possibles (ex. 0.05 = par 5 %) */
  step: number;
  /** Pendant le glissement, à chaque nouvelle valeur */
  onValueChange: (value: number) => void;
  /** Au lâcher du doigt (ou après un geste de lecteur d'écran) */
  onSlidingComplete: (value: number) => void;
  accessibilityLabel: string;
  /** Valeur lue par le lecteur d'écran (ex. « 80 % ») */
  valueText: string;
};

export function NeuSlider({
  value,
  step,
  onValueChange,
  onSlidingComplete,
  accessibilityLabel,
  valueText,
}: NeuSliderProps) {
  const [width, setWidth] = useState(0);
  // Point de départ du geste : position dans le curseur et sur l'écran.
  // Pendant le glissement, on suit le déplacement du doigt sur l'écran
  // (pageX) : locationX dépend de la vue sous le doigt, moins fiable.
  const start = useRef({ x: 0, pageX: 0 });
  const lastValue = useRef(value);

  const snap = (raw: number) => {
    const clamped = Math.min(1, Math.max(0, raw));
    // Arrondi au pas, sans flottants du genre 0.15000000000000002
    return Math.round(Math.round(clamped / step) * step * 1000) / 1000;
  };

  // Le centre du bouton va de THUMB/2 à width - THUMB/2
  const valueAt = (x: number) =>
    width > THUMB ? snap((x - THUMB / 2) / (width - THUMB)) : value;

  const update = (next: number) => {
    if (next === lastValue.current) return;
    lastValue.current = next;
    onValueChange(next);
  };

  const onGrant = (e: GestureResponderEvent) => {
    start.current = { x: e.nativeEvent.locationX, pageX: e.nativeEvent.pageX };
    lastValue.current = value;
    update(valueAt(start.current.x));
    // true : empêche le défilement vertical de la page de reprendre le geste
    return true;
  };

  const onMove = (e: GestureResponderEvent) => {
    update(
      valueAt(start.current.x + e.nativeEvent.pageX - start.current.pageX),
    );
  };

  const onEnd = () => onSlidingComplete(lastValue.current);

  const thumbLeft = value * Math.max(0, width - THUMB);

  return (
    <View
      style={styles.container}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onEnd}
      onResponderTerminate={onEnd}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(value * 100),
        text: valueText,
      }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        // Par 10 % : par 5 %, le réglage serait long au lecteur d'écran
        const delta = e.nativeEvent.actionName === "increment" ? 2 : -2;
        const next = snap(value + delta * step);
        if (next !== value) onSlidingComplete(next);
      }}
    >
      {/* Les dessins ignorent le toucher : c'est toujours ce conteneur qui le
          reçoit, et locationX est mesuré depuis son bord gauche */}
      <View pointerEvents="none" style={styles.track}>
        <View style={[styles.fill, { width: thumbLeft + THUMB / 2 }]} />
      </View>
      <View pointerEvents="none" style={[styles.thumb, { left: thumbLeft }]}>
        <View style={styles.thumbDot} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Zone de toucher plus haute que le rail, plus facile à attraper
  container: { height: 40, justifyContent: "center" },
  track: {
    height: TRACK,
    borderRadius: TRACK / 2,
    backgroundColor: "#1C1917",
    boxShadow: shadows.inSm,
    overflow: "hidden",
  },
  fill: {
    height: TRACK,
    borderRadius: TRACK / 2,
    backgroundImage: gradients.fire,
  },
  thumb: {
    position: "absolute",
    top: (40 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundImage: "linear-gradient(145deg, #3A3431, #24201E)",
    boxShadow: shadows.upSm,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundImage: gradients.fire,
  },
});
