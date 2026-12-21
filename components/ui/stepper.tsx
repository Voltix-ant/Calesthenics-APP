import { Minus, Plus } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";

import { Neu } from "@/components/ui/neu";
import { IntegerInput } from "@/components/ui/integer-input";
import { colors, display, pressed } from "@/constants/theme";

const HOLD_DELAY_MS = 400; // délai avant le début de la répétition
const HOLD_INTERVAL_MS = 100; // vitesse de la répétition (plus petit = plus rapide)

// Bouton rond −/+ qui répète son action tant qu'on le maintient appuyé.
export function HoldButton({
  delta,
  onAdjust,
  accessibilityLabel,
  compact = false,
}: {
  delta: number;
  onAdjust: (delta: number) => void;
  accessibilityLabel: string;
  /** Petit bouton (44 au lieu de 60), pour les Paramètres */
  compact?: boolean;
}) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Dernière version de `onAdjust` : la répétition l'appelle à chaque tour,
  // avec la valeur à jour (et non celle du début de l'appui)
  const onAdjustRef = useRef(onAdjust);
  useEffect(() => {
    onAdjustRef.current = onAdjust;
  });

  const stop = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const start = () => {
    stop(); // sécurité : on repart toujours de zéro
    onAdjust(delta); // 1er appui : on change tout de suite
    timeoutRef.current = setTimeout(() => {
      // si le doigt reste appuyé, on répète
      intervalRef.current = setInterval(
        () => onAdjustRef.current(delta),
        HOLD_INTERVAL_MS,
      );
    }, HOLD_DELAY_MS);
  };

  // Nettoyage si l'écran disparaît pendant qu'on appuie
  useEffect(() => stop, []);

  const Icon = delta > 0 ? Plus : Minus;

  return (
    <Neu
      variant="up-sm"
      style={[styles.button, compact && styles.buttonCompact]}
      pressedStyle={pressed}
      onPressIn={start}
      onPressOut={stop}
      accessibilityLabel={accessibilityLabel}
    >
      <Icon size={compact ? 18 : 22} strokeWidth={2} color={colors.text} />
    </Neu>
  );
}

/**
 * Réglage d'une valeur : − / champ / +. Un appui change la valeur de `step`
 * (1 par défaut), un appui maintenu répète. Le champ se modifie aussi au
 * clavier. `onAdjust` reçoit l'écart (+step / −step) : le parent applique
 * les limites.
 */
export function Stepper({
  value,
  onChange,
  onAdjust,
  accessibilityLabel = "Valeur réalisée",
  compact = false,
  step = 1,
}: {
  value: number;
  onChange: (value: number) => void;
  onAdjust: (delta: number) => void;
  /** Nom du champ pour les lecteurs d'écran */
  accessibilityLabel?: string;
  /** Version réduite, pour les Paramètres */
  compact?: boolean;
  /** Écart d'un appui sur − / + (1 par défaut) */
  step?: number;
}) {
  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      <HoldButton
        delta={-step}
        onAdjust={onAdjust}
        accessibilityLabel={`Retirer ${step}`}
        compact={compact}
      />
      <IntegerInput
        containerStyle={[styles.field, compact && styles.fieldCompact]}
        style={[styles.input, compact && styles.inputCompact]}
        value={value}
        onChange={onChange}
        accessibilityLabel={accessibilityLabel}
      />
      <HoldButton
        delta={step}
        onAdjust={onAdjust}
        accessibilityLabel={`Ajouter ${step}`}
        compact={compact}
      />
    </View>
  );
}

export const stepperStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  field: { width: 104, height: 68, borderRadius: 20 },
  input: { ...display(700), fontSize: 40, textAlign: "center" },
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  button: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  field: { width: 104, height: 68, borderRadius: 20 },
  input: { ...display(700), fontSize: 40, textAlign: "center" },
  rowCompact: { gap: 10 },
  buttonCompact: { width: 44, height: 44, borderRadius: 22 },
  fieldCompact: { width: 68, height: 48, borderRadius: 16 },
  inputCompact: { fontSize: 24 },
});
