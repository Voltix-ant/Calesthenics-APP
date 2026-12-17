import { Check, ChevronDown } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
} from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";

import { Neu } from "@/components/ui/neu";
import { appear } from "@/constants/animations";
import { body, colors, fireStops } from "@/constants/theme";

export type TitleDropdownOption<T extends string> = {
  value: T;
  label: string;
  /** Une ligne d'explication sous le libellé, dans le menu */
  description?: string;
};

/**
 * Titre qui sert aussi de menu (« Évolution ⌄ ») : le titre affiche le choix
 * en cours, et on le touche pour en changer. Le menu s'ouvre juste sous le
 * titre, dans une Modal transparente : il passe ainsi par-dessus tout le
 * reste de l'écran, et toucher à côté le ferme.
 */
export function TitleDropdown<T extends string>({
  options,
  value,
  onChange,
  titleStyle,
  accessibilityLabel,
}: {
  options: TitleDropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  titleStyle: StyleProp<TextStyle>;
  /** Ce que le menu permet de choisir (« Vue du graphique ») */
  accessibilityLabel: string;
}) {
  const reducedMotion = useReducedMotion();
  const triggerRef = useRef<ComponentRef<typeof Pressable>>(null);
  // Position du menu à l'écran ; null = fermé
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const current = options.find((option) => option.value === value);

  // La Modal couvre tout l'écran, barres système comprises : les coordonnées
  // mesurées dans la fenêtre sont donc aussi celles de la Modal
  const open = () =>
    triggerRef.current?.measureInWindow((x, y, _width, height) =>
      setAnchor({ x, y: y + height + 8 }),
    );
  const close = () => setAnchor(null);

  return (
    <>
      <Pressable
        ref={triggerRef}
        onPress={open}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel} : ${current?.label ?? ""}`}
        accessibilityHint="Ouvre le menu pour changer"
        style={({ pressed }) => [styles.trigger, pressed && styles.dimmed]}
      >
        <Text style={titleStyle} role="heading">
          {current?.label}
        </Text>
        <ChevronDown
          size={18}
          strokeWidth={2.25}
          color={colors.textSecondary}
        />
      </Pressable>

      <Modal
        visible={anchor !== null}
        transparent
        animationType="fade"
        onRequestClose={close}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityLabel="Fermer le menu"
        />
        {anchor && (
          <Animated.View
            style={[styles.menuPosition, { top: anchor.y, left: anchor.x }]}
            entering={
              reducedMotion ? undefined : appear({ from: 0.94, duration: 220 })
            }
          >
            <Neu
              variant="up"
              surface="card"
              style={styles.menu}
              accessibilityLabel={accessibilityLabel}
            >
              {options.map((option) => {
                const selected = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    role="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      close();
                      onChange(option.value);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      pressed && styles.optionPressed,
                    ]}
                  >
                    <View style={styles.optionTexts}>
                      <Text
                        style={[
                          styles.optionLabel,
                          selected && styles.optionLabelSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                      {option.description && (
                        <Text style={styles.optionDescription}>
                          {option.description}
                        </Text>
                      )}
                    </View>
                    <View style={styles.check}>
                      {selected && (
                        <Check
                          size={18}
                          strokeWidth={2.5}
                          color={fireStops[1]}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </Neu>
          </Animated.View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: "row", alignItems: "center", gap: 6 },
  dimmed: { opacity: 0.6 },
  menuPosition: {
    position: "absolute",
    // Le menu grandit depuis le titre
    transformOrigin: "top left",
  },
  menu: { width: 280, borderRadius: 18, padding: 6, gap: 2 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  optionPressed: { backgroundColor: "rgba(255,236,220,0.05)" },
  optionTexts: { flex: 1, gap: 2 },
  optionLabel: { ...body(600), fontSize: 15, color: colors.textSecondary },
  optionLabelSelected: { color: colors.text },
  optionDescription: {
    ...body(400),
    fontSize: 12,
    lineHeight: 12 * 1.4,
    color: colors.textTertiary,
  },
  check: { width: 18 },
});
