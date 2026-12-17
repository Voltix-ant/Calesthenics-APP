import type { LoadType, MeasureType } from "@/types/exercise";
import type { SetLoad } from "@/utils/load";

/** Une performance passée, avec le score de difficulté de sa charge */
export type RecordPerf = { value: number; load: SetLoad; score: number };

/**
 * Records d'une série : Charge max (la plus dure, puis le plus de reps) et
 * Volume max (le plus de reps). Pour un exercice sans charge, seul le
 * volume max compte : c'est « le » record.
 */
export type SetRecords = {
  chargeMax: RecordPerf | null;
  volumeMax: RecordPerf | null;
};

// Le format "aplati" utilisé pendant toute la séance : une entrée par série à faire.
export type SessionStep = {
  /** Bloc du workout d'où vient la série (null pour une tentative) */
  blockId: number | null;
  exerciseId: number;
  exerciseName: string;
  exerciseType: MeasureType;
  loadType: LoadType;
  setNumber: number;
  totalSets: number;
  targetValue: number; // dernière perf sur cette série, ou objectif programmé si première fois
  targetLoad: SetLoad; // charge de la dernière fois, ou charge programmée
  previousValue: number | null; // dernière perf sur cette série (null = première fois)
  previousLoad: SetLoad | null;
  records: SetRecords;
  restAfterSeconds: number;
};
