import { useSQLiteContext } from "expo-sqlite";
import { Download, Trash2, Upload, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useRestartApp } from "@/components/app-restart";
import { useDialog } from "@/components/ui/dialog";
import { Neu } from "@/components/ui/neu";
import { body, colors, display, gradients, pressed } from "@/constants/theme";
import { exportBackup, prepareImport, resetApp } from "@/utils/backup";
import { BackupError } from "@/utils/backup-data";

// Section « Données » des Paramètres (inventaire §12) : sauvegarder toutes
// les données dans un fichier, charger une sauvegarde, tout effacer.

const MONTHS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

const formatDate = (date: Date) =>
  `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

const plural = (count: number, word: string) =>
  `${count} ${word}${count > 1 ? "s" : ""}`;

type Task = "export" | "import" | "reset";

export function DataSection() {
  const db = useSQLiteContext();
  const showDialog = useDialog();
  const restartApp = useRestartApp();
  // Opération en cours : les trois boutons sont bloqués pendant ce temps
  const [task, setTask] = useState<Task | null>(null);

  const run = async (next: Task, work: () => Promise<void>) => {
    if (task) return;
    setTask(next);
    try {
      await work();
    } finally {
      setTask(null);
    }
  };

  // Retour à l'accueil, chaque écran relisant les nouvelles données, puis
  // message de confirmation (les boîtes de dialogue survivent au redémarrage)
  const restart = (title: string, message: string) => {
    restartApp();
    showDialog({ title, message });
  };

  const save = () =>
    run("export", async () => {
      try {
        const name = await exportBackup(db);
        if (!name) return; // choix du dossier annulé
        showDialog({
          title: "Sauvegarde créée",
          message: `Le fichier « ${name} » est dans le dossier choisi. Garde-le en lieu sûr (Drive, ordinateur…).`,
        });
      } catch (error) {
        console.warn("Sauvegarde impossible :", error);
        showDialog({
          title: "Sauvegarde impossible",
          message:
            "Le fichier n'a pas pu être créé. Essaie avec un autre dossier.",
        });
      }
    });

  const load = () =>
    run("import", async () => {
      try {
        const prepared = await prepareImport(db);
        if (!prepared) return; // choix du fichier annulé
        const { workouts, exercises, sessions, attempts } = prepared.summary;
        const content = [
          plural(workouts, "entrainement"),
          plural(exercises, "exercice"),
          plural(sessions, "séance"),
          ...(attempts > 0 ? [plural(attempts, "tentative")] : []),
        ].join(", ");
        showDialog({
          title: "Charger cette sauvegarde ?",
          message:
            `Sauvegarde du ${formatDate(prepared.exportedAt)} : ${content}.\n\n` +
            "Elle remplacera toutes les données actuelles de l'appli. Pour les garder, fais d'abord une sauvegarde.",
          buttons: [
            {
              text: "Remplacer mes données",
              style: "destructive",
              // Bloque les boutons pendant le remplacement
              onPress: () =>
                run("import", async () => {
                  try {
                    await prepared.commit();
                  } catch (error) {
                    console.warn(
                      "Chargement de la sauvegarde impossible :",
                      error,
                    );
                    showDialog({
                      title: "Sauvegarde non chargée",
                      message:
                        "Une erreur est survenue. Tes données n'ont pas changé.",
                    });
                    return;
                  }
                  restart(
                    "Sauvegarde chargée",
                    "Tes données ont été remplacées par celles de la sauvegarde.",
                  );
                }),
            },
            { text: "Annuler", style: "cancel", onPress: prepared.cancel },
          ],
        });
      } catch (error) {
        if (!(error instanceof BackupError)) {
          console.warn("Sauvegarde refusée :", error);
        }
        showDialog({
          title: "Sauvegarde non chargée",
          message:
            error instanceof BackupError
              ? error.message
              : "Une erreur est survenue. Tes données n'ont pas changé.",
        });
      }
    });

  const confirmReset = () =>
    showDialog({
      title: "Réinitialiser l'appli ?",
      message:
        "Tous tes entrainements, exercices, séances, records, élastiques, réglages et ta photo seront définitivement effacés.\n\n" +
        "Sans sauvegarde, ils seront perdus pour toujours.",
      buttons: [
        {
          text: "Tout effacer",
          style: "destructive",
          onPress: () =>
            run("reset", async () => {
              try {
                await resetApp(db);
              } catch (error) {
                console.warn("Réinitialisation impossible :", error);
                showDialog({
                  title: "Réinitialisation impossible",
                  message:
                    "Une erreur est survenue. Tes données n'ont pas changé.",
                });
                return;
              }
              restart(
                "Appli réinitialisée",
                "Toutes les données ont été effacées : l'appli est comme au premier lancement.",
              );
            }),
        },
        { text: "Annuler", style: "cancel" },
      ],
    });

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} role="heading">
        Données
      </Text>

      <Neu variant="up" style={styles.card}>
        <DataButton
          icon={Download}
          label={
            task === "export"
              ? "Sauvegarde en cours…"
              : "Sauvegarder mes données"
          }
          onPress={save}
          disabled={task !== null}
        />
        <DataButton
          icon={Upload}
          label={
            task === "import"
              ? "Vérification en cours…"
              : "Charger une sauvegarde"
          }
          onPress={load}
          disabled={task !== null}
        />
        <Text style={styles.hint}>
          La sauvegarde est un fichier qui contient tout : entrainements,
          exercices, séances, élastiques, réglages et photo. Garde-le en lieu
          sûr pour tout retrouver, même sur un autre téléphone.
        </Text>

        <Neu variant="in-sm" style={styles.divider} />

        <DataButton
          icon={Trash2}
          label={task === "reset" ? "Effacement…" : "Réinitialiser l'appli"}
          onPress={confirmReset}
          disabled={task !== null}
          destructive
        />
      </Neu>
    </View>
  );
}

function DataButton({
  icon: Icon,
  label,
  onPress,
  disabled,
  destructive = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  disabled: boolean;
  destructive?: boolean;
}) {
  const color = destructive ? colors.destructive : colors.text;
  return (
    <Neu
      variant="up-sm"
      style={[styles.button, disabled && styles.disabled]}
      pressedStyle={pressed}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Icon size={19} strokeWidth={2} color={color} />
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Neu>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  sectionTitle: { ...display(700), fontSize: 18, paddingHorizontal: 4 },
  card: {
    borderRadius: 24,
    backgroundImage: gradients.card,
    padding: 18,
    gap: 14,
  },
  button: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
    backgroundImage: "linear-gradient(145deg, #2A2624, #1F1C1A)",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  disabled: { opacity: 0.5 },
  buttonText: { ...body(600), fontSize: 15, flexShrink: 1 },
  hint: { ...body(400), fontSize: 13, color: colors.textTertiary },
  divider: { height: 4, borderRadius: 2, marginVertical: 4 },
});
