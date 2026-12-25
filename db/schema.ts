// Uniquement un type : ce fichier ne charge aucun module natif, ce qui
// permet de tester les migrations et l'import hors du téléphone
import type { SQLiteDatabase } from "expo-sqlite";

// ---- Migrations numérotées ----
//
// SQLite réserve dans chaque base un entier, `PRAGMA user_version`, que l'on
// utilise comme numéro de version du schéma (0 pour une base neuve).
// MIGRATIONS[i] fait passer la base de la version i à la version i + 1 :
// au démarrage, on applique dans l'ordre celles qui manquent.
//
// Règles pour la suite :
// - ne jamais modifier une migration déjà livrée (elle a déjà tourné sur des
//   téléphones) : on en ajoute une nouvelle à la fin de la liste ;
// - une migration ne doit jamais perdre de données existantes.

type Migration = (db: SQLiteDatabase) => Promise<void>;

// Version 0 → 1 : le schéma de la v1.1.0, point de départ du système.
// Les bases créées avant les migrations numérotées sont aussi en version 0,
// mais ont déjà des tables : d'où les « IF NOT EXISTS » et les vérifications
// de colonnes, qui reprennent exactement ce que faisait l'appli jusqu'ici.
const migrateToV1: Migration = async (db) => {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('reps', 'time')),
      category TEXT,
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS workouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workout_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('exercise', 'rest')),
      exercise_id INTEGER REFERENCES exercises(id),
      rest_between_sets INTEGER,
      rest_seconds INTEGER
    );

    CREATE TABLE IF NOT EXISTS workout_sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      block_id INTEGER NOT NULL REFERENCES workout_blocks(id) ON DELETE CASCADE,
      set_number INTEGER NOT NULL,
      target_value INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_id INTEGER NOT NULL REFERENCES workouts(id),
      performed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS session_performances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      exercise_id INTEGER NOT NULL REFERENCES exercises(id),
      set_number INTEGER NOT NULL,
      actual_value INTEGER NOT NULL
    );
  `);

  // Ancienne migration : ajoute "description" si elle n'existe pas encore
  const workoutColumns = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(workouts)`,
  );
  if (!workoutColumns.some((col) => col.name === "description")) {
    await db.execAsync(`ALTER TABLE workouts ADD COLUMN description TEXT;`);
  }

  // Ancienne migration : session_performances doit référencer exercise_id +
  // set_number, pas block_id (la table était forcément vide à l'époque, donc
  // un DROP + recréation est sans risque)
  const perfColumns = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(session_performances)`,
  );
  if (perfColumns.some((col) => col.name === "block_id")) {
    await db.execAsync(`
      DROP TABLE session_performances;
      CREATE TABLE session_performances (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        exercise_id INTEGER NOT NULL REFERENCES exercises(id),
        set_number INTEGER NOT NULL,
        actual_value INTEGER NOT NULL
      );
    `);
  }
};

// Version 1 → 2 : type de charge de chaque exercice (aucune, lesté ou
// élastique). Les exercices existants passent en « aucune ».
const migrateToV2: Migration = async (db) => {
  await db.execAsync(`
    ALTER TABLE exercises ADD COLUMN load_type TEXT NOT NULL DEFAULT 'none'
      CHECK (load_type IN ('none', 'weight', 'band'));
  `);
};

// Version 2 → 3 : la charge, série par série.
// - bands : la liste personnelle d'élastiques. On ne les supprime jamais
//   (archived = 1), pour que l'historique garde leur nom et leur résistance.
// - workout_sets : charge prévue de chaque série (objectif du workout).
// - session_performances : charge réellement utilisée.
// Poids en kg pour un exercice lesté (NULL = 0 kg), élastique pour un
// exercice à élastique (NULL = sans élastique). Les deux restent NULL pour un
// exercice sans charge, et pour toutes les séries enregistrées avant.
const migrateToV3: Migration = async (db) => {
  await db.execAsync(`
    CREATE TABLE bands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      resistance_kg REAL NOT NULL CHECK (resistance_kg >= 0),
      archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    ALTER TABLE workout_sets ADD COLUMN target_load_kg REAL;
    ALTER TABLE workout_sets ADD COLUMN target_band_id INTEGER REFERENCES bands(id);
    ALTER TABLE session_performances ADD COLUMN load_kg REAL;
    ALTER TABLE session_performances ADD COLUMN band_id INTEGER REFERENCES bands(id);
  `);
};

// Version 3 → 4 : une séance peut ne pas avoir de workout. C'est le cas
// d'une tentative (une série lancée depuis la page d'un exercice).
// SQLite ne sait pas retirer un NOT NULL : on reconstruit la table (nouvelle
// table, copie des lignes avec leurs id, suppression de l'ancienne, nouveau
// nom). Les clés étrangères sont désactivées pendant les migrations, sinon la
// suppression effacerait en cascade toutes les performances.
const migrateToV4: Migration = async (db) => {
  await db.execAsync(`
    CREATE TABLE sessions_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_id INTEGER REFERENCES workouts(id),
      performed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO sessions_new (id, workout_id, performed_at)
      SELECT id, workout_id, performed_at FROM sessions;
    DROP TABLE sessions;
    ALTER TABLE sessions_new RENAME TO sessions;
  `);
};

// Version 4 → 5 : chaque série réalisée retient le bloc du workout dont elle
// vient. Avant, une série n'était repérée que par exercice + numéro de série :
// avec le même exercice dans deux blocs, la série 1 du bloc A et celle du
// bloc B se mélangeaient (dernière fois, records, historique).
//
// Les séries déjà enregistrées sont rattachées à leur bloc. Pour un exercice
// présent une seule fois dans le workout, il n'y a pas d'ambiguïté. Sinon,
// on s'appuie sur l'ordre d'enregistrement : une séance enregistre ses séries
// dans l'ordre de la séance (id croissants), donc la 1re « série 1 » d'un
// exercice vient de son 1er bloc, la 2e de son 2e bloc, etc. Les workouts ne
// se modifient pas (on les duplique) : leurs blocs n'ont pas bougé depuis.
// Tentatives (sans workout) : block_id reste NULL.
const migrateToV5: Migration = async (db) => {
  await db.execAsync(`
    ALTER TABLE session_performances
      ADD COLUMN block_id INTEGER REFERENCES workout_blocks(id);
  `);

  // Blocs exercice de chaque workout, dans l'ordre : « workout-exercice » →
  // ids des blocs où cet exercice apparaît
  const blocks = await db.getAllAsync<{
    id: number;
    workout_id: number;
    exercise_id: number;
  }>(
    `SELECT id, workout_id, exercise_id FROM workout_blocks
     WHERE type = 'exercise' AND exercise_id IS NOT NULL
     ORDER BY workout_id, order_index`,
  );
  const blocksOf = new Map<string, number[]>();
  for (const block of blocks) {
    const key = `${block.workout_id}-${block.exercise_id}`;
    const list = blocksOf.get(key);
    if (list) list.push(block.id);
    else blocksOf.set(key, [block.id]);
  }

  const perfs = await db.getAllAsync<{
    id: number;
    session_id: number;
    workout_id: number;
    exercise_id: number;
    set_number: number;
  }>(
    `SELECT sp.id, sp.session_id, s.workout_id, sp.exercise_id, sp.set_number
     FROM session_performances sp
     JOIN sessions s ON sp.session_id = s.id
     WHERE s.workout_id IS NOT NULL
     ORDER BY sp.id`,
  );
  // Combien de fois on a déjà vu cette série (séance + exercice + n°) :
  // 0 → 1er bloc de l'exercice, 1 → 2e bloc…
  const seen = new Map<string, number>();
  for (const perf of perfs) {
    const candidates = blocksOf.get(`${perf.workout_id}-${perf.exercise_id}`);
    if (!candidates) continue; // exercice absent du workout : on laisse NULL
    const seenKey = `${perf.session_id}-${perf.exercise_id}-${perf.set_number}`;
    const rank = seen.get(seenKey) ?? 0;
    seen.set(seenKey, rank + 1);
    // Plus d'occurrences que de blocs (ne devrait pas arriver) : 1er bloc
    const blockId = candidates[rank] ?? candidates[0];
    await db.runAsync(
      "UPDATE session_performances SET block_id = ? WHERE id = ?",
      blockId,
      perf.id,
    );
  }
};

// Version 5 → 6 : un exercice peut être archivé (archived = 1). Il n'est
// plus proposé (onglet Exercices, ajout dans un workout), mais reste en base :
// les workouts qui l'utilisent et son historique continuent de fonctionner.
// Seul un exercice jamais utilisé (aucun workout, aucune série) est supprimé
// pour de bon.
const migrateToV6: Migration = async (db) => {
  await db.execAsync(`
    ALTER TABLE exercises ADD COLUMN archived INTEGER NOT NULL DEFAULT 0
      CHECK (archived IN (0, 1));
  `);
};

// Version 6 → 7 : une série peut avoir une charge inconnue (load_unknown = 1).
// C'est le cas des séances d'un exercice fait au poids du corps, puis passé
// sur élastique : on ne sait pas quel élastique elles ont utilisé. Elles
// restent dans l'historique, mais ne comptent plus pour les records, le
// graphique ni l'objectif « dernière fois ».
//
// Rattrapage des exercices déjà passés sur élastique : leurs séries sans
// élastique faites avant leur première séance avec un élastique viennent
// forcément d'avant le passage (s'il n'y a encore aucune séance avec
// élastique, toutes). Seul cas mal classé : un exercice créé directement sur
// élastique dont les premières séances étaient vraiment sans élastique.
const migrateToV7: Migration = async (db) => {
  await db.execAsync(`
    ALTER TABLE session_performances ADD COLUMN load_unknown INTEGER NOT NULL
      DEFAULT 0 CHECK (load_unknown IN (0, 1));

    UPDATE session_performances SET load_unknown = 1
    WHERE band_id IS NULL
      AND exercise_id IN (SELECT id FROM exercises WHERE load_type = 'band')
      AND (SELECT performed_at FROM sessions
           WHERE sessions.id = session_performances.session_id)
        < COALESCE(
            (SELECT MIN(s2.performed_at)
             FROM session_performances sp2
             JOIN sessions s2 ON s2.id = sp2.session_id
             WHERE sp2.exercise_id = session_performances.exercise_id
               AND sp2.band_id IS NOT NULL),
            '9999-12-31');
  `);
};

// Version 7 → 8 : réglages de l'appli (pseudo, photo de profil…), sous forme
// clé → valeur. Une clé absente = réglage par défaut. Ajouter un réglage
// plus tard ne demandera donc pas de nouvelle migration.
const migrateToV8: Migration = async (db) => {
  await db.execAsync(`
    CREATE TABLE settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);
};

// Version 8 → 9 : un entrainement peut être archivé (archived = 1), comme un
// exercice depuis la v6. Il disparaît de « Mes entrainements », mais ses
// séances restent dans l'historique (Profil, records, page des exercices).
// Seul un entrainement jamais réalisé est supprimé pour de bon. Les
// éléments archivés se restaurent depuis les Paramètres.
const migrateToV9: Migration = async (db) => {
  await db.execAsync(`
    ALTER TABLE workouts ADD COLUMN archived INTEGER NOT NULL DEFAULT 0
      CHECK (archived IN (0, 1));
  `);
};

// Version 9 → 10 : durée d'une séance ou tentative, en secondes, du début au
// récap (stat « Temps d'entraînement » du Profil). Les séances d'avant n'en
// ont pas (NULL) : leur durée est inconnue, elles ne comptent pas dans le
// temps total.
const migrateToV10: Migration = async (db) => {
  await db.execAsync(`
    ALTER TABLE sessions ADD COLUMN duration_seconds INTEGER
      CHECK (duration_seconds IS NULL OR duration_seconds >= 0);
  `);
};

const MIGRATIONS: Migration[] = [
  migrateToV1,
  migrateToV2,
  migrateToV3,
  migrateToV4,
  migrateToV5,
  migrateToV6,
  migrateToV7,
  migrateToV8,
  migrateToV9,
  migrateToV10,
];

/** Version du schéma attendue par cette version de l'appli */
export const SCHEMA_VERSION = MIGRATIONS.length;

// ---- Application des migrations ----
// Sert à l'ouverture de la base, et à l'import d'une sauvegarde faite par
// une version plus ancienne de l'appli (utils/backup-data.ts) : la
// sauvegarde est rechargée dans le schéma de sa version, puis migrée
// jusqu'à la version actuelle, exactement comme une vraie base.

/**
 * Fait passer la base de la version `from` à la version `to`. Laisse les
 * clés étrangères actives à la fin, même en cas d'échec.
 */
export async function runMigrations(
  db: SQLiteDatabase,
  from: number,
  to: number,
) {
  try {
    if (from < to) {
      // Clés étrangères désactivées pendant les migrations : pour modifier une
      // table en profondeur, SQLite oblige à la reconstruire (nouvelle table,
      // copie des lignes, suppression de l'ancienne). Avec les clés étrangères
      // actives, supprimer l'ancienne effacerait en cascade les lignes qui y
      // font référence. Ce réglage ne peut pas changer pendant une
      // transaction, il se fait donc avant.
      await db.execAsync(`PRAGMA foreign_keys = OFF;`);
      for (let version = from; version < to; version++) {
        const migrate = MIGRATIONS[version];
        const nextVersion = version + 1;
        // Une transaction par migration : si elle échoue, tout est annulé et
        // la base reste intacte dans sa version précédente.
        await db.withTransactionAsync(async () => {
          // Liens cassés déjà présents avant (normalement aucun) : on ne les
          // reproche pas à la migration
          const brokenBefore = await db.getAllAsync(`PRAGMA foreign_key_check`);
          await migrate(db);
          const brokenAfter = await db.getAllAsync(`PRAGMA foreign_key_check`);
          if (brokenAfter.length > brokenBefore.length) {
            throw new Error(
              `La migration vers la version ${nextVersion} a cassé des liens entre tables`,
            );
          }
          // Dans la même transaction : la version n'avance que si la
          // migration a entièrement réussi
          await db.execAsync(`PRAGMA user_version = ${nextVersion};`);
        });
      }
    }
  } finally {
    // Les clés étrangères ne sont pas enregistrées dans le fichier : il faut
    // les réactiver à chaque ouverture de la base, migrations ou pas
    await db.execAsync(`PRAGMA foreign_keys = ON;`);
  }
}

export async function getSchemaVersion(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>(
    `PRAGMA user_version`,
  );
  return row?.user_version ?? 0;
}

// ---- Ouverture de la base (onInit du SQLiteProvider) ----
// Rien d'autre n'accède à la base pendant ce temps : l'appli n'est affichée
// qu'une fois cette fonction terminée.
//
// Plus de copie de sauvegarde avant migration (jusqu'à la 1.3.0) : chaque
// migration est annulée entièrement si elle échoue, et l'utilisateur peut
// exporter ses données depuis les Paramètres.

export const initializeDatabase = async (db: SQLiteDatabase) => {
  // Meilleures performances ; ce réglage reste enregistré dans le fichier
  await db.execAsync(`PRAGMA journal_mode = WAL;`);
  await runMigrations(db, await getSchemaVersion(db), SCHEMA_VERSION);
};
