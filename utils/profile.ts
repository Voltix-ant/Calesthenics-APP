import { Directory, File, Paths } from "expo-file-system";
import type { SQLiteDatabase } from "expo-sqlite";

// Profil de l'utilisateur (inventaire §11 et §12) : pseudo et photo.
//
// Les deux sont des réglages de la table `settings`. La photo choisie est
// copiée dans le dossier de l'appli : elle reste affichée même si on la
// supprime ensuite de la galerie. La base ne garde que le nom du fichier,
// pas son chemin complet, qui dépend de l'installation.

export const PSEUDO_MAX_LENGTH = 20;

export type Profile = {
  pseudo: string | null;
  /** Adresse du fichier, prête pour <Image>, ou null sans photo */
  photoUri: string | null;
};

const photoDirectory = () => new Directory(Paths.document, "profil");

async function getSetting(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM settings WHERE key = ?`,
    key,
  );
  return row?.value ?? null;
}

/** Enregistre un réglage ; null le remet par défaut (ligne supprimée) */
async function setSetting(
  db: SQLiteDatabase,
  key: string,
  value: string | null,
) {
  if (value === null) {
    await db.runAsync(`DELETE FROM settings WHERE key = ?`, key);
  } else {
    await db.runAsync(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      key,
      value,
    );
  }
}

export async function loadProfile(db: SQLiteDatabase): Promise<Profile> {
  const [pseudo, photoName] = await Promise.all([
    getSetting(db, "pseudo"),
    getSetting(db, "photo"),
  ]);
  let photoUri: string | null = null;
  if (photoName) {
    const file = new File(photoDirectory(), photoName);
    // Fichier disparu (ne devrait pas arriver) : on retombe sur « pas de photo »
    if (file.exists) photoUri = file.uri;
  }
  return { pseudo, photoUri };
}

/** Espaces de début et de fin retirés ; un pseudo vide = pas de pseudo */
export function cleanPseudo(text: string) {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

export async function savePseudo(db: SQLiteDatabase, text: string) {
  await setSetting(db, "pseudo", cleanPseudo(text));
}

/**
 * Copie l'image choisie (fichier temporaire du sélecteur) dans le dossier de
 * l'appli, l'enregistre comme photo de profil et supprime l'ancienne.
 * Renvoie l'adresse de la nouvelle photo.
 */
export async function saveProfilePhoto(
  db: SQLiteDatabase,
  pickedUri: string,
): Promise<string> {
  const picked = new File(pickedUri);
  const directory = photoDirectory();
  directory.create({ intermediates: true, idempotent: true });
  // Nom différent à chaque fois : <Image> ne réaffiche pas l'ancienne photo
  // gardée en cache sous le même nom
  const name = `photo-${Date.now()}${picked.extension || ".jpg"}`;
  const copy = new File(directory, name);
  await picked.copy(copy);

  const previous = await getSetting(db, "photo");
  await setSetting(db, "photo", name);
  if (previous) deleteQuietly(new File(directory, previous));
  return copy.uri;
}

export async function removeProfilePhoto(db: SQLiteDatabase) {
  const previous = await getSetting(db, "photo");
  await setSetting(db, "photo", null);
  if (previous) deleteQuietly(new File(photoDirectory(), previous));
}

// Supprimer l'ancien fichier n'est que du ménage : un échec ne doit pas
// faire échouer l'enregistrement
function deleteQuietly(file: File) {
  try {
    if (file.exists) file.delete();
  } catch (error) {
    console.warn("Ancienne photo de profil non supprimée :", error);
  }
}
