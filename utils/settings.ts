import type { SQLiteDatabase } from "expo-sqlite";

// Réglages de l'appli (table `settings`, migration v8) : une valeur texte par
// clé. Une clé absente = réglage par défaut.
//
// Clés utilisées :
// - "pseudo", "photo" : profil (utils/profile.ts) ;
// - "sfx_volume" : volume des sons, de 0 à 1 (components/settings-provider.tsx) ;
// - "countdown_seconds" : décompte avant un chrono, en secondes (idem) ;
// - "rest_between_sets_seconds", "rest_block_seconds" : repos proposés à la
//   création d'un bloc d'entrainement, en secondes (idem) ;
// - "vibrations" : 1 = activées, 0 = coupées (idem) ;
// - "weekly_sessions_target" : séances par semaine pour la flamme du Profil
//   (components/settings-provider.tsx) ;
// - "last_backup_at" : date ISO de la dernière sauvegarde faite ou chargée
//   (utils/backup.ts), propre au téléphone : jamais exportée.

export async function getSetting(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM settings WHERE key = ?`,
    key,
  );
  return row?.value ?? null;
}

/** Enregistre un réglage ; null le remet par défaut (ligne supprimée) */
export async function setSetting(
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
