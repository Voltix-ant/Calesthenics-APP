import {
  backupDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";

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

const MIGRATIONS: Migration[] = [
  migrateToV1,
  migrateToV2,
  migrateToV3,
  migrateToV4,
];

/** Version du schéma attendue par cette version de l'appli */
export const SCHEMA_VERSION = MIGRATIONS.length;

// ---- Sauvegarde avant migration ----
// Avant de modifier la structure d'une base qui contient déjà des données,
// on en fait une copie complète à côté d'elle, dans le même dossier :
// « callisthenie-sauvegarde-v0.db » pour une base qui était en version 0.
// En cas de problème découvert après coup, on peut repartir de cet état.
//
// La copie passe par l'API de sauvegarde de SQLite (copie page par page,
// cohérente même en mode WAL). Si elle échoue, on migre quand même : chaque
// migration est de toute façon annulée entièrement si elle échoue.

export const backupFileName = (db: SQLiteDatabase, fromVersion: number) => {
  const base = (db.databasePath.split(/[\\/]/).pop() ?? "base").replace(
    /\.db$/,
    "",
  );
  return `${base}-sauvegarde-v${fromVersion}.db`;
};

async function backupBeforeMigration(db: SQLiteDatabase, fromVersion: number) {
  // Base toute neuve : rien à sauvegarder
  const tables = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'`,
  );
  if (!tables || tables.n === 0) return;

  let backup: SQLiteDatabase | null = null;
  try {
    backup = await openDatabaseAsync(backupFileName(db, fromVersion));
    // Une copie de cette version existe déjà (migration précédente
    // interrompue) : on garde la première, la plus proche de l'original
    const existing = await backup.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM sqlite_master`,
    );
    if (existing && existing.n > 0) return;
    await backupDatabaseAsync({ sourceDatabase: db, destDatabase: backup });
  } catch (error) {
    console.warn("Sauvegarde avant migration impossible :", error);
  } finally {
    await backup?.closeAsync();
  }
}

// ---- Ouverture de la base (onInit du SQLiteProvider) ----
// Rien d'autre n'accède à la base pendant ce temps : l'appli n'est affichée
// qu'une fois cette fonction terminée.

export const initializeDatabase = async (db: SQLiteDatabase) => {
  // Meilleures performances ; ce réglage reste enregistré dans le fichier
  await db.execAsync(`PRAGMA journal_mode = WAL;`);

  const row = await db.getFirstAsync<{ user_version: number }>(
    `PRAGMA user_version`,
  );
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion < SCHEMA_VERSION) {
    await backupBeforeMigration(db, currentVersion);
  }

  try {
    if (currentVersion < SCHEMA_VERSION) {
      // Clés étrangères désactivées pendant les migrations : pour modifier une
      // table en profondeur, SQLite oblige à la reconstruire (nouvelle table,
      // copie des lignes, suppression de l'ancienne). Avec les clés étrangères
      // actives, supprimer l'ancienne effacerait en cascade les lignes qui y
      // font référence. Ce réglage ne peut pas changer pendant une
      // transaction, il se fait donc avant.
      await db.execAsync(`PRAGMA foreign_keys = OFF;`);
      for (let version = currentVersion; version < SCHEMA_VERSION; version++) {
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
};
