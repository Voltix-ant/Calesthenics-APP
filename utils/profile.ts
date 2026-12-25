import { Directory, File, Paths } from "expo-file-system";
import type { SQLiteDatabase } from "expo-sqlite";

import {
  photoExtension,
  photoMimeType,
  type BackupPhoto,
} from "@/utils/backup-data";
import { getSetting, setSetting } from "@/utils/settings";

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

// Seuls les noms donnés par l'appli sont acceptés : un nom venu d'ailleurs
// (« ../… ») ne peut pas désigner un autre fichier du téléphone
const PHOTO_NAME = /^photo-\d+\.(jpg|png|webp)$/;

/** Fichier de la photo enregistrée, s'il existe */
async function currentPhotoFile(db: SQLiteDatabase) {
  const name = await getSetting(db, "photo");
  if (!name || !PHOTO_NAME.test(name)) return null;
  const file = new File(photoDirectory(), name);
  // Fichier disparu (ne devrait pas arriver) : on retombe sur « pas de photo »
  return file.exists ? file : null;
}

export async function loadProfile(db: SQLiteDatabase): Promise<Profile> {
  const [pseudo, photo] = await Promise.all([
    getSetting(db, "pseudo"),
    currentPhotoFile(db),
  ]);
  return {
    // Coupé par sécurité (un pseudo plus long ne peut venir que d'ailleurs)
    pseudo: pseudo?.slice(0, PSEUDO_MAX_LENGTH) ?? null,
    photoUri: photo?.uri ?? null,
  };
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
  const extension = picked.extension.toLowerCase();
  const name = `photo-${Date.now()}${
    extension === ".png" || extension === ".webp" ? extension : ".jpg"
  }`;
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

// ---- Sauvegarde (utils/backup.ts) ----

/** La photo actuelle, à ranger dans un fichier de sauvegarde */
export async function readPhotoForBackup(
  db: SQLiteDatabase,
): Promise<BackupPhoto | null> {
  const file = await currentPhotoFile(db);
  const mimeType = file && photoMimeType(file.extension);
  if (!file || !mimeType) return null;
  return { mimeType, base64: await file.base64() };
}

/** Écrit la photo d'une sauvegarde dans le dossier de l'appli ; renvoie son nom */
export async function writePhotoFromBackup(photo: BackupPhoto) {
  const directory = photoDirectory();
  directory.create({ intermediates: true, idempotent: true });
  const name = `photo-${Date.now()}${photoExtension(photo)}`;
  const file = new File(directory, name);
  file.create();
  await file.write(photo.base64, { encoding: "base64" });
  return name;
}

/** Supprime une photo du dossier de l'appli */
export function deleteProfilePhoto(name: string) {
  if (PHOTO_NAME.test(name)) deleteQuietly(new File(photoDirectory(), name));
}

/** Supprime les photos du dossier de l'appli, sauf `keep` */
export function deleteProfilePhotos(keep: string | null = null) {
  const directory = photoDirectory();
  if (!directory.exists) return;
  for (const entry of directory.list()) {
    if (entry instanceof File && entry.name !== keep) deleteQuietly(entry);
  }
}
