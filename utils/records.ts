// Records d'un exercice (voir l'inventaire, « Charge max » et « Volume max »).
// Chaque performance porte un `score` de charge (utils/load.ts, loadScore) :
// plus il est haut, plus la série était dure.
//
// Les listes doivent être passées du plus ancien au plus récent : en cas
// d'égalité, le record garde la première date où il a été atteint.

export type ScoredPerf = { value: number; score: number };

/** Charge max : la charge la plus dure, puis le plus de reps (ou de temps) */
export function bestChargeMax<T extends ScoredPerf>(perfs: T[]): T | null {
  let best: T | null = null;
  for (const perf of perfs) {
    if (
      best === null ||
      perf.score > best.score ||
      (perf.score === best.score && perf.value > best.value)
    ) {
      best = perf;
    }
  }
  return best;
}

/**
 * Volume max : le plus de reps (ou de temps), quelle que soit la charge.
 * À valeur égale, la charge la plus dure l'emporte.
 */
export function bestVolumeMax<T extends ScoredPerf>(perfs: T[]): T | null {
  let best: T | null = null;
  for (const perf of perfs) {
    if (
      best === null ||
      perf.value > best.value ||
      (perf.value === best.value && perf.score > best.score)
    ) {
      best = perf;
    }
  }
  return best;
}
