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
  size = "md",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** `sm` : version compacte (ex. 5 périodes du graphique) */
  size?: "md" | "sm";
}) {
  const small = size === "sm";
  return (
    <Neu
      variant={small ? "in-sm" : "in"}
      style={[styles.track, small && styles.trackSmall]}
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
            style={[
              styles.option,
              small && styles.optionSmall,
              selected && styles.optionSelected,
            ]}
          >
            {selected ? (
              <GradientText
                style={[styles.labelSelected, small && styles.labelSmall]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {option.label}
              </GradientText>
            ) : (
              // Un libellé long (« Poids du corps ») se réduit pour tenir
              <Text
                style={[styles.label, small && styles.labelSmall]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {option.label}
              </Text>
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
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  optionSelected: {
    backgroundImage: "linear-gradient(145deg, #2A2624, #211E1C)",
    boxShadow: shadows.upSm,
  },
  label: { ...body(600), fontSize: 15, color: colors.textTertiary },
  labelSelected: { ...body(700), fontSize: 15 },
  trackSmall: { height: 40, padding: 4, borderRadius: 14, gap: 4 },
  optionSmall: { borderRadius: 10 },
  labelSmall: { fontSize: 12 },
});
