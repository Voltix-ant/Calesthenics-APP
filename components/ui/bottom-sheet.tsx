import { useEffect, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { KeyboardAvoidingContainer } from "@/components/keyboard-avoiding-container";
import { colors, screenBottom } from "@/constants/theme";

// Feuille du bas (inventaire, « Feuille du bas ») : elle monte du bas de
// l'écran par-dessus un voile sombre. Le bouton retour d'Android, un appui
// sur le voile ou « Annuler » la referment.
//
// Le contenu est une fonction qui reçoit `close` : `close(after)` fait
// redescendre la feuille, puis exécute `after` (qui doit la démonter, en
// passant `visible` à false). Sans `after`, c'est `onClose` qui est appelé.

const SHEET_EASING = Easing.bezier(0.2, 0.8, 0.2, 1);
const OPEN_MS = 450;
const VEIL_MS = 300;
const CLOSE_MS = 250;
/** Glissé vers le bas au-delà de cette distance (dp) ou vitesse (dp/s) : fermeture */
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 900;

export type CloseSheet = (after?: () => void) => void;

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  accessibilityLabel: string;
  children: (close: CloseSheet) => ReactNode;
};

// Le contenu n'existe que pendant que la feuille est ouverte : son state
// repart donc de zéro à chaque ouverture.
export function BottomSheet(props: BottomSheetProps) {
  if (!props.visible) return null;
  return <SheetModal {...props} />;
}

function SheetModal({ onClose, accessibilityLabel, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();

  // progress : 0 = fermée, 1 = ouverte. La hauteur de la feuille, mesurée,
  // sert à la faire partir exactement de sous l'écran.
  const progress = useSharedValue(0);
  const sheetHeight = useSharedValue(1000);
  // Évite de lancer deux fermetures (double appui)
  const closing = useSharedValue(false);

  useEffect(() => {
    progress.set(withTiming(1, { duration: OPEN_MS, easing: SHEET_EASING }));
  }, [progress]);

  const close: CloseSheet = (after = onClose) => {
    if (closing.get()) return;
    closing.set(true);
    progress.set(
      withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.ease) }, () =>
        scheduleOnRN(after),
      ),
    );
  };
  // Fermeture sans enregistrer (glisser vers le bas). Déclarée avant le
  // geste, qui l'emporte avec lui sur le fil d'animation.
  const dismiss = () => close();

  // Glisser la feuille vers le bas pour la fermer : `drag` suit le doigt
  // (jamais vers le haut). Au lâcher, assez bas ou assez vite → fermeture,
  // sinon elle remonte à sa place.
  const drag = useSharedValue(0);
  const pan = usePanGesture({
    // Ne démarre qu'après 12 dp vers le bas : les appuis sur les boutons et
    // les champs passent normalement, un geste horizontal est ignoré
    activeOffsetY: 12,
    failOffsetX: [-20, 20],
    onUpdate: (e) => {
      drag.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(dismiss);
      } else {
        drag.set(withTiming(0, { duration: 200, easing: SHEET_EASING }));
      }
    },
  });

  const veilStyle = useAnimatedStyle(() => ({
    opacity:
      Math.min(1, progress.value * (OPEN_MS / VEIL_MS)) *
      (1 - Math.min(1, drag.value / sheetHeight.value)),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: (1 - progress.value) * sheetHeight.value + drag.value },
    ],
  }));

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={() => close()}
      // Le voile passe aussi sous les barres système
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* Une Modal Android est une fenêtre à part : les gestes y ont besoin
          de leur propre racine */}
      <GestureHandlerRootView style={styles.root}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
        />

        {/* Le clavier pousse la feuille vers le haut */}
        <KeyboardAvoidingContainer>
          {/* Zone au-dessus de la feuille : un appui sur le voile la ferme */}
          <Pressable
            style={styles.veilArea}
            onPress={() => close()}
            accessibilityLabel="Fermer"
            accessibilityRole="button"
          />
          <GestureDetector gesture={pan}>
            <Animated.View
              style={[
                styles.sheet,
                { paddingBottom: screenBottom(26, insets.bottom) },
                sheetStyle,
              ]}
              onLayout={(e) => sheetHeight.set(e.nativeEvent.layout.height)}
              role="dialog"
              accessibilityLabel={accessibilityLabel}
            >
              <View style={styles.handle} />
              {children(close)}
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingContainer>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  veil: { backgroundColor: "rgba(10,8,7,0.72)" },
  veilArea: { flex: 1 },
  sheet: {
    // La feuille ne dépasse pas l'écran : son contenu défile au besoin
    maxHeight: "92%",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: colors.background,
    boxShadow:
      "0 -18px 50px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,236,220,0.05)",
    paddingTop: 12,
    paddingHorizontal: 24,
    gap: 20,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#3A3532",
  },
});
