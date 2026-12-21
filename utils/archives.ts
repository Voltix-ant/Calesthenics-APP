import type { SQLiteDatabase } from "expo-sqlite";

// Entrainements et exercices archivés (inventaire §12, section Archives).
// Archiver cache un élément des listes sans rien effacer : ses séances, ses
// records et les workouts qui l'utilisent restent intacts. Restaurer le
// remet simplement dans les listes ; supprimer l'efface pour de bon, avec
// ses séances.

export type ArchiveKind = "workouts" | "exercises";

export type ArchivedItem = {
  id: number;
  name: string;
  /** Séances où il a été fait (tentatives comprises pour un exercice) */
  sessionCount: number;
  /** Date de la dernière séance, null s'il n'a jamais été fait */
  lastPerformedAt: string | null;
};

/** Nombre d'éléments archivés de chaque sorte */
export async function countArchived(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ workouts: number; exercises: number }>(
    `SELECT
       (SELECT COUNT(*) FROM workouts WHERE archived = 1) AS workouts,
       (SELECT COUNT(*) FROM exercises WHERE archived = 1) AS exercises`,
  );
  return { workouts: row?.workouts ?? 0, exercises: row?.exercises ?? 0 };
}

const QUERIES: Record<ArchiveKind, string> = {
  workouts: `
    SELECT w.id, w.name,
           COUNT(s.id) AS sessionCount,
           MAX(s.performed_at) AS lastPerformedAt
      FROM workouts w
      LEFT JOIN sessions s ON s.workout_id = w.id
     WHERE w.archived = 1
     GROUP BY w.id`,
  exercises: `
    SELECT e.id, e.name,
           COUNT(DISTINCT s.id) AS sessionCount,
           MAX(s.performed_at) AS lastPerformedAt
      FROM exercises e
      LEFT JOIN session_performances sp ON sp.exercise_id = e.id
      LEFT JOIN sessions s ON s.id = sp.session_id
     WHERE e.archived = 1
     GROUP BY e.id`,
};

/** Éléments archivés, par ordre alphabétique à la française */
export async function loadArchived(db: SQLiteDatabase, kind: ArchiveKind) {
  const rows = await db.getAllAsync<ArchivedItem>(QUERIES[kind]);
  return rows.sort((a, b) => a.name.localeCompare(b.name, "fr-FR"));
}

/** Remet l'élément dans les listes */
export async function restoreArchived(
  db: SQLiteDatabase,
  kind: ArchiveKind,
  id: number,
) {
  // Nom de table choisi parmi deux constantes, jamais venu de l'extérieur
  const table = kind === "workouts" ? "workouts" : "exercises";
  await db.runAsync(`UPDATE ${table} SET archived = 0 WHERE id = ?`, id);
}

/**
 * Noms des entrainements (archivés compris) dont un bloc utilise
 * l'exercice. Tant qu'il y en a, l'exercice ne peut pas être supprimé : un
 * entrainement ne se modifie pas, il perdrait un bloc en plein milieu.
 */
export async function workoutsUsingExercise(
  db: SQLiteDatabase,
  exerciseId: number,
) {
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT DISTINCT w.name
       FROM workout_blocks wb
       JOIN workouts w ON w.id = wb.workout_id
      WHERE wb.exercise_id = ?
      ORDER BY w.name`,
    exerciseId,
  );
  return rows.map((row) => row.name);
}

/**
 * Supprime définitivement un élément archivé, avec ses séances. Tout ou
 * rien : en cas d'erreur, la base reste comme avant.
 *
 * - Entrainement : ses séances (et leurs séries, en cascade), puis
 *   l'entrainement (et ses blocs et objectifs, en cascade). Les séances
 *   passent en premier : sessions référence workouts sans cascade.
 * - Exercice, seulement s'il n'est dans aucun entrainement : ses tentatives
 *   qui ne contiennent que lui, puis ses séries restantes, puis l'exercice.
 */
export async function deleteArchived(
  db: SQLiteDatabase,
  kind: ArchiveKind,
  id: number,
) {
  // Nom de table choisi parmi deux constantes, jamais venu de l'extérieur
  const table = kind === "workouts" ? "workouts" : "exercises";
  await db.withTransactionAsync(async () => {
    // Vérifié avant toute suppression : un élément non archivé n'est jamais
    // touché, ses séances non plus
    const row = await db.getFirstAsync<{ archived: number }>(
      `SELECT archived FROM ${table} WHERE id = ?`,
      id,
    );
    if (row?.archived !== 1) throw new Error("Élément non archivé");

    if (kind === "workouts") {
      await db.runAsync("DELETE FROM sessions WHERE workout_id = ?", id);
      await db.runAsync("DELETE FROM workouts WHERE id = ?", id);
      return;
    }
    const used = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM workout_blocks WHERE exercise_id = ?",
      id,
    );
    if ((used?.n ?? 0) > 0) {
      throw new Error("Exercice encore utilisé dans un entrainement");
    }
    // Tentatives (séances sans entrainement) faites uniquement de cet
    // exercice : vides une fois ses séries retirées
    await db.runAsync(
      `DELETE FROM sessions
        WHERE workout_id IS NULL
          AND id IN (SELECT session_id FROM session_performances
                      WHERE exercise_id = ?)
          AND NOT EXISTS (SELECT 1 FROM session_performances sp
                           WHERE sp.session_id = sessions.id
                             AND sp.exercise_id <> ?)`,
      id,
      id,
    );
    await db.runAsync(
      "DELETE FROM session_performances WHERE exercise_id = ?",
      id,
    );
    await db.runAsync("DELETE FROM exercises WHERE id = ?", id);
  });
}
