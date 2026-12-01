import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { Band } from "@/utils/load";

// La liste des élastiques, chargée une fois et partagée par tous les écrans
// (éditeur de workout, séance, page exercice). Un élastique créé dans un menu
// apparaît ainsi tout de suite dans les autres.
//
// Elle contient aussi les élastiques archivés : ils ne sont plus proposés,
// mais l'historique doit pouvoir afficher leur nom et leur résistance.

type BandsContextValue = {
  /** Tous les élastiques, archivés compris */
  bands: Band[];
  /** Élastiques proposés dans les menus, du plus aidant au moins aidant */
  activeBands: Band[];
  bandById: (id: number) => Band | undefined;
  /** Résistance en kg (pour comparer les charges) */
  bandResistance: (id: number) => number | undefined;
  createBand: (name: string, resistanceKg: number) => Promise<Band>;
};

const BandsContext = createContext<BandsContextValue | null>(null);

export function useBands() {
  const value = useContext(BandsContext);
  if (!value) throw new Error("useBands doit être utilisé sous <BandsProvider>");
  return value;
}

export function BandsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [bands, setBands] = useState<Band[]>([]);

  useEffect(() => {
    db.getAllAsync<Band>(
      "SELECT id, name, resistance_kg, archived FROM bands",
    ).then(setBands);
  }, [db]);

  const byId = new Map(bands.map((band) => [band.id, band]));
  const activeBands = bands
    .filter((band) => band.archived === 0)
    .sort((a, b) => b.resistance_kg - a.resistance_kg);

  const createBand = async (name: string, resistanceKg: number) => {
    const result = await db.runAsync(
      "INSERT INTO bands (name, resistance_kg) VALUES (?, ?)",
      name,
      resistanceKg,
    );
    const band: Band = {
      id: result.lastInsertRowId,
      name,
      resistance_kg: resistanceKg,
      archived: 0,
    };
    setBands((prev) => [...prev, band]);
    return band;
  };

  return (
    <BandsContext.Provider
      value={{
        bands,
        activeBands,
        bandById: (id) => byId.get(id),
        bandResistance: (id) => byId.get(id)?.resistance_kg,
        createBand,
      }}
    >
      {children}
    </BandsContext.Provider>
  );
}
