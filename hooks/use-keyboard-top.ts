import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

/**
 * Position du haut du clavier à l'écran (en dp, depuis le haut de l'écran),
 * ou null quand il est fermé.
 *
 * Utile dans une Modal plein écran : sa vue commence en haut de l'écran, on
 * peut donc limiter un contenu à « tout ce qui est au-dessus du clavier »
 * (maxHeight = keyboardTop − position du contenu). Dans une Modal Android,
 * KeyboardAvoidingView se trompe sur la place prise par le clavier et en
 * réserve beaucoup trop : la boîte devient minuscule.
 *
 * `Keyboard.metrics()` donne l'état au montage : le clavier peut déjà être
 * ouvert (champ actif juste avant d'ouvrir la Modal), et dans ce cas aucun
 * événement « clavier ouvert » n'arrivera.
 */
export function useKeyboardTop() {
  const [keyboardTop, setKeyboardTop] = useState<number | null>(
    () => Keyboard.metrics()?.screenY ?? null,
  );

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (event) =>
      setKeyboardTop(event.endCoordinates.screenY),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardTop(null),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return keyboardTop;
}
