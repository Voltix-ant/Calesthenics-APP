import { useRouter } from "expo-router";
import {
  createContext,
  Fragment,
  useContext,
  useState,
  type ReactNode,
} from "react";

// Redémarrage de l'appli « de l'intérieur », après un chargement de
// sauvegarde ou une réinitialisation (Paramètres › Données).
//
// Les écrans et les contextes (élastiques, réglages, historique du
// Chrono…) gardent en mémoire ce qu'ils ont lu dans la base : il faut les
// recréer pour qu'ils relisent les nouvelles données. Changer la `key` du
// Fragment les démonte tous et les remonte, comme au lancement. La base
// (SQLiteProvider) et les boîtes de dialogue, placées au-dessus, restent
// en place : un message peut donc s'afficher juste après.
//
// (reloadAppAsync, le vrai rechargement de l'appli, ne fait rien dans
// Expo Go.)

const AppRestartContext = createContext<(() => void) | null>(null);

export function useRestartApp() {
  const restart = useContext(AppRestartContext);
  if (!restart) {
    throw new Error(
      "useRestartApp doit être utilisé sous <AppRestartBoundary>",
    );
  }
  return restart;
}

export function AppRestartBoundary({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [generation, setGeneration] = useState(0);

  const restart = () => {
    // Retour à l'accueil d'abord : sans ça, la navigation pourrait rouvrir
    // l'écran où l'on était (les Paramètres)
    if (router.canDismiss()) router.dismissAll();
    router.replace("/");
    setGeneration((value) => value + 1);
  };

  return (
    <AppRestartContext.Provider value={restart}>
      <Fragment key={generation}>{children}</Fragment>
    </AppRestartContext.Provider>
  );
}
