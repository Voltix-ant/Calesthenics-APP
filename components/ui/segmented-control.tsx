import { Pressable, StyleSheet, Text } from "react-native";

import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { body, colors, shadows } from "@/constants/theme";

/**
 * Sélecteur à options exclusives (« Répétitions | Temps ») : une piste en
 * creux, l'option choisie en relief avec son texte en dégradé feu.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}) {
  return (
    <Neu
      variant="in"
      style={styles.track}
      // radiogroup : les lecteurs d'écran annoncent un choix unique
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            role="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.option, selected && styles.optionSelected]}
          >
            {selected ? (
              <GradientText style={styles.labelSelected}>
                {option.label}
              </GradientText>
            ) : (
              <Text style={styles.label}>{option.label}</Text>
            )}
          </Pressable>
        );
      })}
    </Neu>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 52,
    padding: 5,
    borderRadius: 18,
    flexDirection: "row",
    gap: 6,
  },
  option: {
    flex: 1,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  optionSelected: {
    backgroundImage: "linear-gradient(145deg, #2A2624, #211E1C)",
    boxShadow: shadows.upSm,
  },
  label: { ...body(600), fontSize: 15, color: colors.textTertiary },
  labelSelected: { ...body(700), fontSize: 15 },
});
