import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { NeuTextInput } from "@/components/ui/neu-text-input";
import { HoldButton, stepperStyles } from "@/components/ui/stepper";
import { display } from "@/constants/theme";
import { formatKg, parseKg, sanitizeKgInput } from "@/utils/load";

const STEP_KG = 1;

/**
 * Saisie d'un poids ajouté, en kg (décimal accepté : « 22,5 »).
 * - `compact` : champ seul (éditeur de workout, récap) ;
 * - `stepper` : − / champ / +, d'un pas de 1 kg (révision en séance).
 *
 * Le texte du champ est gardé tel que tapé (on peut écrire « 22, » avant
 * « 22,5 ») et remis au propre quand on quitte le champ.
 */
export function WeightInput({
  value,
  onChange,
  variant,
  accessibilityLabel,
}: {
  value: number;
  onChange: (kg: number) => void;
  variant: "compact" | "stepper";
  accessibilityLabel: string;
}) {
  const [text, setText] = useState(formatKg(value));

  const changeText = (input: string) => {
    const cleaned = sanitizeKgInput(input);
    setText(cleaned);
    onChange(parseKg(cleaned));
  };

  const adjust = (delta: number) => {
    const next = Math.max(0, Math.round((value + delta) * 100) / 100);
    setText(formatKg(next));
    onChange(next);
  };

  const field = (
    <NeuTextInput
      variant="in-sm"
      containerStyle={
        variant === "compact" ? styles.compactField : stepperStyles.field
      }
      style={variant === "compact" ? styles.compactInput : styles.bigInput}
      keyboardType="decimal-pad"
      value={text}
      onChangeText={changeText}
      onBlur={() => setText(formatKg(value))}
      selectTextOnFocus
      accessibilityLabel={accessibilityLabel}
    />
  );

  if (variant === "compact") return field;

  return (
    <View style={stepperStyles.row}>
      <HoldButton
        delta={-STEP_KG}
        onAdjust={adjust}
        accessibilityLabel="Retirer 1 kg"
      />
      {field}
      <HoldButton
        delta={STEP_KG}
        onAdjust={adjust}
        accessibilityLabel="Ajouter 1 kg"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  compactField: { width: 76, height: 46, borderRadius: 14 },
  compactInput: { ...display(700), fontSize: 18, textAlign: "center" },
  // « 22,5 » doit tenir dans le champ du réglage
  bigInput: { ...display(700), fontSize: 34, textAlign: "center" },
});
