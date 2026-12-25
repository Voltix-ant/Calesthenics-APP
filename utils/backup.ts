import Constants from "expo-constants";
import { Directory, File, Paths } from "expo-file-system";
import {
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";

import { dayKey } from "@/utils/activity";
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  BACKUP_MESSAGES,
  BackupError,
  clearAllData,
  exportData,
  LAST_BACKUP_KEY,
  loadBackupInto,
  MAX_BACKUP_BYTES,
  parseBackup,
  replaceAllData,
  serializeBackup,
  summarizeBackup,
  type Backup,
} from "@/utils/backup-data";
import {
  deleteProfilePhoto,
  deleteProfilePhotos,
  readPhotoForBackup,
  writePhotoFromBackup,
} from "@/utils/profile";
import { getSetting, setSetting } from "@/utils/settings";

// Sauvegarde, chargement et remise à zéro (Paramètres › Données). Ce fichier
// gère le téléphone (dossiers, fichiers, base temporaire) ; les données
// elles-mêmes sont traitées par utils/backup-data.ts.
//
// Après un chargement ou une remise à zéro, l'appli doit redémarrer
// (components/app-restart.tsx) : chaque écran relit alors la base.

/** Base temporaire où une sauvegarde est préparée avant de remplacer les données */
const IMPORT_DATABASE = "import-en-cours.db";

const isPickerCancel = (error: unknown) =>
  error instanceof Error && /cancel/i.test(error.message);

// ---- Sauvegarder ----

/**
 * Demande un dossier, puis y écrit un fichier avec toutes les données.
 * Renvoie le nom du fichier, ou null si on a annulé le choix du dossier.
 */
export async function exportBackup(db: SQLiteDatabase) {
  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isPickerCancel(error)) return null;
    throw error;
  }

  const data = await exportData(db);
  const backup: Backup = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: data.schemaVersion,
    appVersion: Constants.expoConfig?.version ?? null,
    exportedAt: new Date().toISOString(),
    tables: data.tables,
    photo: await readPhotoForBackup(db),
  };
  // Le dossier choisi est géré par Android : un fichier du même nom n'est
  // pas écrasé, le nouveau reçoit un « (1) »
  const name = `callisthenie-sauvegarde-${dayKey(new Date())}.json`;
  const file = directory.createFile(name, "application/json");
  await file.write(serializeBackup(backup));
  // Le fichier est écrit : un échec ici ne doit pas annoncer l'inverse
  await setSetting(db, LAST_BACKUP_KEY, backup.exportedAt).catch((error) =>
    console.warn("Date de sauvegarde non enregistrée :", error),
  );
  return name;
}

/** Date de la dernière sauvegarde faite ou chargée, null s'il n'y en a pas */
export async function getLastBackupDate(db: SQLiteDatabase) {
  const stored = await getSetting(db, LAST_BACKUP_KEY);
  if (stored === null) return null;
  const date = new Date(stored);
  return Number.isNaN(date.getTime()) ? null : date;
}

// ---- Charger ----

export type PreparedImport = {
  /** Date de la sauvegarde */
  exportedAt: Date;
  summary: ReturnType<typeof summarizeBackup>;
  /** Remplace les données actuelles par celles de la sauvegarde */
  commit: () => Promise<void>;
  /** Abandonne : les données actuelles restent telles quelles */
  cancel: () => Promise<void>;
};

/**
 * Fait choisir un fichier, le vérifie et le prépare entièrement (migrations
 * comprises) dans une base temporaire. Les données actuelles ne changent
 * qu'au `commit`. Renvoie null si on a annulé le choix du fichier ; lève une
 * BackupError (message pour l'utilisateur) si le fichier ne convient pas.
 */
export async function prepareImport(
  db: SQLiteDatabase,
): Promise<PreparedImport | null> {
  // Tous types de fichiers : selon l'appli qui l'a rangé (Drive, mail…), un
  // .json n'est pas toujours reconnu comme tel. Le contenu est vérifié.
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  const file = picked.result;

  if (file.size > MAX_BACKUP_BYTES) {
    throw new BackupError(BACKUP_MESSAGES.tooBig);
  }
  let text: string;
  try {
    text = await file.text();
  } catch (error) {
    console.warn("Lecture de la sauvegarde impossible :", error);
    throw new BackupError(BACKUP_MESSAGES.unreadable);
  }
  const backup = parseBackup(text);

  // Reste d'un import interrompu (appli fermée en plein milieu)
  await deleteImportDatabase();
  const temp = await openDatabaseAsync(IMPORT_DATABASE);
  const discard = async () => {
    await temp.closeAsync().catch(() => {});
    await deleteImportDatabase();
  };
  try {
    await loadBackupInto(temp, backup);
  } catch (error) {
    await discard();
    throw error;
  }

  return {
    exportedAt: new Date(backup.exportedAt),
    summary: summarizeBackup(backup),
    cancel: discard,
    commit: async () => {
      let photoName: string | null = null;
      try {
        if (backup.photo) {
          photoName = await writePhotoFromBackup(backup.photo);
          await setSetting(temp, "photo", photoName);
        }
        // Les données sont alors celles de la sauvegarde : elle devient la
        // dernière sauvegarde de ce téléphone
        await setSetting(
          temp,
          LAST_BACKUP_KEY,
          new Date(backup.exportedAt).toISOString(),
        );
        await replaceAllData(db, temp.databasePath);
      } catch (error) {
        // Données inchangées : on retire la photo qu'on venait d'écrire
        if (photoName) deleteProfilePhoto(photoName);
        throw error;
      } finally {
        await discard();
      }
      // Les anciennes photos ne servent plus
      deleteProfilePhotos(photoName);
    },
  };
}

async function deleteImportDatabase() {
  try {
    await deleteDatabaseAsync(IMPORT_DATABASE);
  } catch {
    // Pas de base temporaire : rien à faire
  }
}

// ---- Réinitialiser ----

/** Efface toutes les données, la photo et les anciennes copies de la base */
export async function resetApp(db: SQLiteDatabase) {
  await clearAllData(db);
  deleteProfilePhotos();
  deleteLegacyDatabaseCopies();
}

// Copies faites avant chaque migration jusqu'à la 1.3.0
// (« callisthenie-sauvegarde-v7.db »), dans le dossier des bases
function deleteLegacyDatabaseCopies() {
  try {
    const directory = new Directory(Paths.document, "SQLite");
    if (!directory.exists) return;
    for (const entry of directory.list()) {
      if (
        entry instanceof File &&
        /^callisthenie-sauvegarde-v\d+\.db(-wal|-shm|-journal)?$/.test(
          entry.name,
        )
      ) {
        entry.delete();
      }
    }
  } catch (error) {
    console.warn("Anciennes copies de la base non supprimées :", error);
  }
}
