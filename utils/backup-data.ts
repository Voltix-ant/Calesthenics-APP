// Uniquement des types : ce fichier ne charge aucun module natif, ce qui
// permet de le tester hors du téléphone (export, vérification, import).
import type { SQLiteDatabase, SQLiteStatement } from "expo-sqlite";

import { getSchemaVersion, runMigrations, SCHEMA_VERSION } from "@/db/schema";

// ---- Sauvegarde des données (Paramètres › Données, inventaire §12) ----
//
// Une sauvegarde est un fichier JSON qui contient toutes les lignes de
// toutes les tables, plus la photo de profil :
//
//   {
//     "format": "callisthenie-sauvegarde",
//     "formatVersion": 1,          // version de cette enveloppe
//     "schemaVersion": 8,          // version de la base qui l'a produite
//     "appVersion": "1.4.0",       // pour information
//     "exportedAt": "2026-12-19T10:00:00.000Z",
//     "tables": { "exercises": [{ "id": 1, "name": "Pompes", ... }], ... },
//     "photo": { "mimeType": "image/jpeg", "base64": "..." } | null
//   }
//
// Compatibilité avec les versions à venir : une sauvegarde n'est jamais
// convertie à la main. À l'import, on crée une base temporaire vide, on lui
// applique les migrations jusqu'à la version de la sauvegarde, on y range
// les lignes, puis on applique les migrations restantes : une vieille
// sauvegarde suit exactement le chemin d'une vieille base. Il suffit donc de
// continuer à écrire des migrations correctes (db/schema.ts).
//
// Sécurité : le fichier vient de l'extérieur, rien n'y est exécuté.
// - JSON.parse seulement (aucune évaluation de code) ;
// - seules des valeurs simples sont acceptées (texte, nombre, null) ;
// - les noms de tables et de colonnes du fichier ne vont dans une requête
//   qu'après avoir été retrouvés dans le schéma réel de la base ; les
//   valeurs passent toujours en paramètres (?), jamais dans le texte SQL ;
// - SQLite vérifie ensuite chaque contrainte (types, NOT NULL, CHECK) et les
//   liens entre tables ;
// - la photo n'est acceptée que si c'est vraiment une image JPEG, PNG ou
//   WebP, et c'est l'appli qui choisit son nom de fichier.
// Tout est préparé dans la base temporaire : en cas de problème, les
// données actuelles ne sont jamais touchées.

export const BACKUP_FORMAT = "callisthenie-sauvegarde";
export const BACKUP_FORMAT_VERSION = 1;

/** Taille maximale d'un fichier de sauvegarde */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;
/** Photo de 11 Mo au plus (en base64, 4 caractères pour 3 octets) */
const MAX_PHOTO_BASE64_LENGTH = 15_000_000;
/** Plus long qu'une description ou des notes, sans laisser passer n'importe quoi */
const MAX_TEXT_LENGTH = 10_000;
const MAX_ROWS = 1_000_000;

/** Date (ISO) de la dernière sauvegarde faite ou chargée sur ce téléphone */
export const LAST_BACKUP_KEY = "last_backup_at";

/**
 * Réglages propres à ce téléphone, jamais sauvegardés (et ignorés s'ils
 * sont dans un fichier) : « photo » est le nom d'un fichier local, recréé à
 * l'import à partir de la photo du fichier ; la date de dernière sauvegarde
 * est fixée à l'export et au chargement.
 */
export const LOCAL_SETTING_KEYS = ["photo", LAST_BACKUP_KEY];

export type BackupValue = string | number | null;
export type BackupRow = Record<string, BackupValue>;

export type BackupPhoto = {
  mimeType: (typeof PHOTO_TYPES)[number]["mimeType"];
  base64: string;
};

export type Backup = {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  appVersion: string | null;
  exportedAt: string;
  tables: Record<string, BackupRow[]>;
  photo: BackupPhoto | null;
};

/** Erreur à montrer telle quelle à l'utilisateur */
export class BackupError extends Error {}

export const BACKUP_MESSAGES = {
  notABackup: "Ce fichier n'est pas une sauvegarde de l'appli.",
  damaged: "Cette sauvegarde est abîmée ou incomplète.",
  newer: "Mets l'appli à jour pour charger cette sauvegarde.",
  tooBig: "Fichier trop gros pour être une sauvegarde.",
  unreadable: "Ce fichier n'a pas pu être lu.",
};

// Signature des images acceptées : début du base64 de leurs premiers octets
const PHOTO_TYPES = [
  { mimeType: "image/jpeg", prefix: "/9j/", extension: ".jpg" },
  { mimeType: "image/png", prefix: "iVBORw0KGgo", extension: ".png" },
  { mimeType: "image/webp", prefix: "UklGR", extension: ".webp" },
] as const;

export function photoExtension(photo: BackupPhoto) {
  return PHOTO_TYPES.find((type) => type.mimeType === photo.mimeType)!
    .extension;
}

export function photoMimeType(extension: string) {
  const ext = extension.toLowerCase() === ".jpeg" ? ".jpg" : extension;
  return PHOTO_TYPES.find((type) => type.extension === ext.toLowerCase())
    ?.mimeType;
}

// ---- Lecture du schéma ----

/** Nom SQL entre guillemets (un nom venu du schéma, jamais du fichier seul) */
const quoteName = (name: string) => `"${name.replace(/"/g, '""')}"`;

type Schema = "main" | "backup_import";

async function userTables(db: SQLiteDatabase, schema: Schema = "main") {
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT name FROM ${schema}.sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
     ORDER BY name`,
  );
  return rows.map((row) => row.name);
}

async function tableColumns(
  db: SQLiteDatabase,
  table: string,
  schema: Schema = "main",
) {
  return db.getAllAsync<{ name: string; type: string }>(
    `PRAGMA ${schema}.table_info(${quoteName(table)})`,
  );
}

// ---- Export ----

/** Toutes les lignes de toutes les tables, et la version de la base */
export async function exportData(
  db: SQLiteDatabase,
): Promise<Pick<Backup, "schemaVersion" | "tables">> {
  const tables: Record<string, BackupRow[]> = {};
  for (const table of await userTables(db)) {
    let rows = await db.getAllAsync<BackupRow>(
      `SELECT * FROM ${quoteName(table)} ORDER BY rowid`,
    );
    if (table === "settings") {
      rows = rows.filter(
        (row) => !LOCAL_SETTING_KEYS.includes(String(row.key)),
      );
    }
    tables[table] = rows;
  }
  return { schemaVersion: await getSchemaVersion(db), tables };
}

export function serializeBackup(backup: Backup) {
  return JSON.stringify(backup);
}

// ---- Vérification du fichier ----

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

const isInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value);

function damaged(): never {
  throw new BackupError(BACKUP_MESSAGES.damaged);
}

/**
 * Lit le texte d'un fichier et vérifie qu'il a la forme d'une sauvegarde.
 * Le contenu des tables est vérifié ensuite, contre le vrai schéma
 * (loadBackupInto).
 */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError(BACKUP_MESSAGES.notABackup);
  }
  if (!isPlainObject(data) || data.format !== BACKUP_FORMAT) {
    throw new BackupError(BACKUP_MESSAGES.notABackup);
  }

  const { formatVersion, schemaVersion, appVersion, exportedAt } = data;
  if (!isInteger(formatVersion) || formatVersion < 1) damaged();
  if (!isInteger(schemaVersion) || schemaVersion < 1) damaged();
  if (formatVersion > BACKUP_FORMAT_VERSION || schemaVersion > SCHEMA_VERSION) {
    throw new BackupError(BACKUP_MESSAGES.newer);
  }
  if (
    typeof exportedAt !== "string" ||
    exportedAt.length > 40 ||
    Number.isNaN(Date.parse(exportedAt))
  ) {
    damaged();
  }
  if (
    appVersion !== undefined &&
    appVersion !== null &&
    (typeof appVersion !== "string" || appVersion.length > 40)
  ) {
    damaged();
  }

  if (!isPlainObject(data.tables)) damaged();
  const tables: Record<string, BackupRow[]> = {};
  let rowCount = 0;
  for (const [table, rows] of Object.entries(data.tables)) {
    if (!Array.isArray(rows)) damaged();
    rowCount += rows.length;
    if (rowCount > MAX_ROWS) damaged();
    for (const row of rows) {
      if (!isPlainObject(row)) damaged();
      for (const value of Object.values(row)) {
        const valid =
          value === null ||
          (typeof value === "number" && Number.isFinite(value)) ||
          (typeof value === "string" && value.length <= MAX_TEXT_LENGTH);
        if (!valid) damaged();
      }
    }
    tables[table] = rows as BackupRow[];
  }

  return {
    format: BACKUP_FORMAT,
    formatVersion,
    schemaVersion,
    appVersion: typeof appVersion === "string" ? appVersion : null,
    exportedAt,
    tables,
    photo: parsePhoto(data.photo),
  };
}

function parsePhoto(photo: unknown): BackupPhoto | null {
  if (photo === undefined || photo === null) return null;
  if (!isPlainObject(photo)) damaged();
  const { mimeType, base64 } = photo;
  const type = PHOTO_TYPES.find((t) => t.mimeType === mimeType);
  if (
    !type ||
    typeof base64 !== "string" ||
    base64.length > MAX_PHOTO_BASE64_LENGTH ||
    base64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
    // Le contenu doit vraiment commencer comme une image de ce type
    !base64.startsWith(type.prefix)
  ) {
    damaged();
  }
  return { mimeType: type.mimeType, base64 };
}

// ---- Import ----

/** La valeur convient-elle au type déclaré de la colonne ? */
function fitsColumn(value: BackupValue, declaredType: string) {
  if (value === null) return true; // NOT NULL : vérifié par SQLite
  const type = declaredType.toUpperCase();
  if (type.includes("INT")) return isInteger(value);
  if (type.includes("REAL") || type.includes("FLOA") || type.includes("DOUB")) {
    return typeof value === "number";
  }
  if (type.includes("TEXT") || type.includes("CHAR") || type.includes("CLOB")) {
    return typeof value === "string";
  }
  return true;
}

/**
 * Range la sauvegarde dans `temp`, une base vide, puis la migre jusqu'à la
 * version actuelle. Lève une BackupError si le contenu ne convient pas.
 */
export async function loadBackupInto(temp: SQLiteDatabase, backup: Backup) {
  if ((await userTables(temp)).length > 0) {
    throw new Error("La base temporaire de l'import n'est pas vide");
  }
  // Schéma exact de la version qui a produit la sauvegarde
  await runMigrations(temp, 0, backup.schemaVersion);
  const knownTables = new Set(await userTables(temp));

  // Clés étrangères coupées pendant le remplissage (l'ordre des tables n'a
  // plus d'importance), puis vérifiées d'un coup à la fin
  await temp.execAsync(`PRAGMA foreign_keys = OFF;`);
  const statements = new Map<string, SQLiteStatement>();
  try {
    await temp.withTransactionAsync(async () => {
      for (const [table, rows] of Object.entries(backup.tables)) {
        if (!knownTables.has(table)) damaged();
        const columnTypes = new Map(
          (await tableColumns(temp, table)).map((c) => [c.name, c.type]),
        );
        for (const row of rows) {
          if (
            table === "settings" &&
            LOCAL_SETTING_KEYS.includes(String(row.key))
          ) {
            continue;
          }
          const names = Object.keys(row);
          if (names.length === 0) damaged();
          for (const name of names) {
            const type = columnTypes.get(name);
            if (type === undefined || !fitsColumn(row[name], type)) damaged();
          }
          // Une requête préparée par table et par jeu de colonnes : bien plus
          // rapide que de la recompiler à chaque ligne
          const sql = `INSERT INTO ${quoteName(table)} (${names
            .map(quoteName)
            .join(", ")}) VALUES (${names.map(() => "?").join(", ")})`;
          let statement = statements.get(sql);
          if (!statement) {
            statement = await temp.prepareAsync(sql);
            statements.set(sql, statement);
          }
          await statement.executeAsync(names.map((name) => row[name]));
        }
      }
      const broken = await temp.getAllAsync(`PRAGMA foreign_key_check`);
      if (broken.length > 0) damaged();
    });
  } catch (error) {
    if (error instanceof BackupError) throw error;
    // Contrainte non respectée (doublon, NOT NULL, CHECK…)
    console.warn("Sauvegarde refusée :", error);
    damaged();
  } finally {
    for (const statement of statements.values()) {
      await statement.finalizeAsync();
    }
    await temp.execAsync(`PRAGMA foreign_keys = ON;`);
  }

  // Mise au niveau de la version actuelle de l'appli
  try {
    await runMigrations(temp, backup.schemaVersion, SCHEMA_VERSION);
  } catch (error) {
    console.warn("Migration de la sauvegarde impossible :", error);
    damaged();
  }
}

/**
 * Remplace toutes les données de `db` par celles de la base `tempPath`
 * (préparée par loadBackupInto). Tout ou rien : en cas d'erreur, `db` reste
 * comme avant.
 */
export async function replaceAllData(db: SQLiteDatabase, tempPath: string) {
  await db.execAsync(`PRAGMA foreign_keys = OFF;`);
  // Le chemin passe en paramètre, comme une valeur
  await db.runAsync(`ATTACH DATABASE ? AS backup_import`, tempPath);
  try {
    await db.withTransactionAsync(async () => {
      await deleteAllRows(db);
      for (const table of await userTables(db, "backup_import")) {
        // Noms des colonnes explicites : leur ordre peut différer d'une base
        // à l'autre selon l'historique de ses migrations
        const columns = (await tableColumns(db, table, "backup_import"))
          .map((column) => quoteName(column.name))
          .join(", ");
        await db.execAsync(
          `INSERT INTO main.${quoteName(table)} (${columns})
           SELECT ${columns} FROM backup_import.${quoteName(table)}`,
        );
      }
      const broken = await db.getAllAsync(`PRAGMA main.foreign_key_check`);
      if (broken.length > 0) {
        throw new Error("Liens cassés après le remplacement des données");
      }
    });
  } finally {
    await db.execAsync(`DETACH DATABASE backup_import`);
    await db.execAsync(`PRAGMA foreign_keys = ON;`);
  }
}

/** Vide toutes les tables : l'appli redevient comme neuve */
export async function clearAllData(db: SQLiteDatabase) {
  await db.execAsync(`PRAGMA foreign_keys = OFF;`);
  try {
    await db.withTransactionAsync(() => deleteAllRows(db));
  } finally {
    await db.execAsync(`PRAGMA foreign_keys = ON;`);
  }
}

async function deleteAllRows(db: SQLiteDatabase) {
  for (const table of await userTables(db)) {
    await db.execAsync(`DELETE FROM main.${quoteName(table)}`);
  }
  // Compteurs des identifiants (AUTOINCREMENT) : repartent de 1
  const sequence = await db.getFirstAsync(
    `SELECT name FROM main.sqlite_master WHERE name = 'sqlite_sequence'`,
  );
  if (sequence) await db.execAsync(`DELETE FROM main.sqlite_sequence`);
}

// ---- Résumé affiché avant l'import ----

export function summarizeBackup(backup: Backup) {
  const sessions = backup.tables.sessions ?? [];
  return {
    // Archivés = retirés de la liste par l'utilisateur (une sauvegarde
    // d'avant la v9 n'a pas de colonne archived pour les entrainements)
    workouts: (backup.tables.workouts ?? []).filter(
      (workout) => workout.archived !== 1,
    ).length,
    exercises: (backup.tables.exercises ?? []).filter(
      (exercise) => exercise.archived !== 1,
    ).length,
    // Tentatives (sans entrainement) à part
    sessions: sessions.filter((session) => session.workout_id !== null).length,
    attempts: sessions.filter((session) => session.workout_id === null).length,
  };
}
