import { useState, type ComponentProps } from "react";

import { NeuTextInput } from "@/components/ui/neu-text-input";

type IntegerInputProps = Omit<
  ComponentProps<typeof NeuTextInput>,
  // `onChange` existe déjà sur TextInput (événement natif) : on le remplace
  // par le nôtre, qui reçoit directement le nombre
  "value" | "onChange" | "onChangeText" | "keyboardType"
> & {
  value: number;
  onChange: (value: number) => void;
};

/**
 * Champ d'un nombre entier positif (reps, secondes).
 *
 * Le parent ne stocke qu'un nombre : un champ vide y vaut 0. Si on affichait
 * directement ce nombre, effacer le dernier chiffre ferait aussitôt
 * réapparaître « 0 ». On garde donc le texte tapé (`draft`) tant qu'il
 * correspond à la valeur du parent : un champ vidé reste vide pendant la
 * saisie. Si la valeur change par ailleurs (boutons − / +), le texte tapé ne
 * correspond plus et le champ réaffiche la valeur. En quittant le champ, il
 * se remet au propre (« 0 » s'il est resté vide).
 */
export function IntegerInput({
  value,
  onChange,
  onBlur,
  ...inputProps
}: IntegerInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown =
    draft !== null && (parseInt(draft, 10) || 0) === value
      ? draft
      : value.toString();

  return (
    <NeuTextInput
      {...inputProps}
      keyboardType="number-pad"
      value={shown}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, "").slice(0, 4);
        setDraft(digits);
        onChange(parseInt(digits, 10) || 0);
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
    />
  );
}
