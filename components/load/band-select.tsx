import { Check, ChevronDown, Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
// Version gesture-handler : la liste défile sans gêner le geste « glisser
// vers le bas pour fermer » de la feuille
import { ScrollView } from "react-native-gesture-handler";

import { useBands } from "@/components/bands-provider";
import { SheetActions, sheetStyles } from "@/components/exercise-sheet";
import { BottomSheet, type CloseSheet } from "@/components/ui/bottom-sheet";
import { GradientText } from "@/components/ui/gradient-text";
import { Neu } from "@/components/ui/neu";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { body, colors, display, shadows } from "@/constants/theme";
import { normalizeExerciseName } from "@/types/exercise";
import {
  formatBandResistance,
  formatLoad,
  parseKg,
  sanitizeKgInput,
  type Band,
} from "@/utils/load";

/**
 * Champ de choix d'un élastique (null = sans élastique). Un appui ouvre une
 * feuille avec la liste personnelle, du plus aidant au moins aidant, et
 * « + Nouvel élastique » pour en créer un sur place.
 */
export function BandSelect({
  bandId,
  onChange,
  size,
  accessibilityLabel,
}: {
  bandId: number | null;
  onChange: (bandId: number | null) => void;
  /** `compact` : hauteur d'un champ de série ; `large` : révision en séance */
  size: "compact" | "large";
  accessibilityLabel: string;
}) {
  const { bandById } = useBands();
  const [open, setOpen] = useState(false);
  const label = formatLoad("band", { kg: 0, bandId }, bandById);

  return (
    <>
      <Neu
        variant="in-sm"
        style={[styles.field, size === "large" && styles.fieldLarge]}
        onPress={() => setOpen(true)}
        accessibilityLabel={`${accessibilityLabel} : ${label}`}
      >
        <Text
          style={[styles.fieldText, size === "large" && styles.fieldTextLarge]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <ChevronDown size={18} strokeWidth={2} color={colors.fireMid} />
      </Neu>

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        accessibilityLabel="Choisir un élastique"
      >
        {(close) => (
          <BandPicker
            selectedId={bandId}
            close={close}
            onPick={(id) => {
              onChange(id);
              setOpen(false);
            }}
          />
        )}
      </BottomSheet>
    </>
  );
}

function BandPicker({
  selectedId,
  close,
  onPick,
}: {
  selectedId: number | null;
  close: CloseSheet;
  /** Appelé une fois la feuille refermée */
  onPick: (bandId: number | null) => void;
}) {
  const { activeBands, bandById, createBand } = useBands();
  const [creating, setCreating] = useState(false);

  // L'élastique choisi reste visible même s'il a été archivé depuis
  const selected = selectedId === null ? undefined : bandById(selectedId);
  const options: Band[] =
    selected && selected.archived === 1
      ? [...activeBands, selected]
      : activeBands;

  const pick = (id: number | null) => close(() => onPick(id));

  if (creating) {
    return (
      <NewBandForm
        existing={activeBands}
        onCancel={() => setCreating(false)}
        onCreate={async (name, resistance) => {
          const band = await createBand(name, resistance);
          pick(band.id);
        }}
      />
    );
  }

  return (
    <>
      <Text style={sheetStyles.title} role="heading">
        Choisir un élastique
      </Text>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        role="radiogroup"
      >
        {/* Du plus aidant au moins aidant : « Sans élastique » (aucune aide)
            vient donc en dernier */}
        {options.map((band) => (
          <BandOption
            key={band.id}
            label={band.name}
            detail={formatBandResistance(band)}
            selected={band.id === selectedId}
            onPress={() => pick(band.id)}
          />
        ))}
        <BandOption
          label="Sans élastique"
          detail="0 kg"
          selected={selectedId === null}
          onPress={() => pick(null)}
        />
        {activeBands.length === 0 && (
          <Text style={styles.empty}>
            Aucun élastique pour l'instant. Crée le premier ci-dessous.
          </Text>
        )}
      </ScrollView>

      <Pressable
        style={styles.addBand}
        onPress={() => setCreating(true)}
        accessibilityRole="button"
      >
        <Plus size={16} strokeWidth={2} color={colors.tabActive} />
        <Text style={styles.addBandText}>Nouvel élastique</Text>
      </Pressable>

      <Pressable
        style={sheetStyles.cancel}
        onPress={() => close()}
        accessibilityRole="button"
      >
        <Text style={[sheetStyles.cancelText, styles.centered]}>Annuler</Text>
      </Pressable>
    </>
  );
}

// Option de la liste : en relief quand elle est choisie, texte en dégradé
function BandOption({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.option, selected && styles.optionSelected]}
    >
      {selected ? (
        <GradientText style={styles.optionLabelSelected}>{label}</GradientText>
      ) : (
        <Text style={styles.optionLabel}>{label}</Text>
      )}
      <View style={styles.optionRight}>
        <Text style={styles.optionDetail}>{detail}</Text>
        {selected && (
          <Check size={18} strokeWidth={2.5} color={colors.fireMid} />
        )}
      </View>
    </Pressable>
  );
}

function NewBandForm({
  existing,
  onCancel,
  onCreate,
}: {
  existing: Band[];
  onCancel: () => void;
  onCreate: (name: string, resistanceKg: number) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [resistance, setResistance] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (trimmed === "" || saving) return;
    const kg = parseKg(resistance);
    if (kg <= 0) {
      setError("Indique la résistance de l'élastique, en kg.");
      return;
    }
    const wanted = normalizeExerciseName(trimmed);
    if (existing.some((band) => normalizeExerciseName(band.name) === wanted)) {
      setError("Un élastique porte déjà ce nom.");
      return;
    }
    setSaving(true);
    try {
      await onCreate(trimmed, kg);
    } catch {
      setSaving(false);
      setError("L'élastique n'a pas pu être créé.");
    }
  };

  return (
    <>
      <View style={sheetStyles.titleBlock}>
        <Text style={sheetStyles.title} role="heading">
          Nouvel élastique
        </Text>
        <Text style={sheetStyles.noteText}>
          La résistance sert à comparer tes élastiques : plus elle est forte,
          plus l'élastique aide.
        </Text>
      </View>

      <View style={sheetStyles.field}>
        <Text style={sheetStyles.fieldLabel}>Nom</Text>
        <NeuTextInput
          containerStyle={sheetStyles.textField}
          style={sheetStyles.textInput}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder="Ex: Vert"
          maxLength={40}
          autoFocus
          accessibilityLabel="Nom de l'élastique"
        />
      </View>

      <View style={sheetStyles.field}>
        <Text style={sheetStyles.fieldLabel}>Résistance</Text>
        <View style={styles.resistanceRow}>
          <NeuTextInput
            containerStyle={[sheetStyles.textField, styles.resistanceField]}
            style={[sheetStyles.textInput, styles.resistanceInput]}
            value={resistance}
            onChangeText={(text) => {
              setResistance(sanitizeKgInput(text));
              setError(null);
            }}
            placeholder="25"
            keyboardType="decimal-pad"
            accessibilityLabel="Résistance en kg"
          />
          <Text style={styles.resistanceUnit}>kg</Text>
        </View>
        {error && <Text style={sheetStyles.error}>{error}</Text>}
      </View>

      <SheetActions
        label="Créer et choisir"
        onSave={handleCreate}
        disabled={saving}
        onCancel={onCancel}
      />
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 46,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  fieldLarge: { height: 56, borderRadius: 18, paddingHorizontal: 18 },
  fieldText: { ...body(600), flex: 1, fontSize: 15 },
  fieldTextLarge: { fontSize: 17 },
  // Une liste qui défile coupe ce qui dépasse de ses bords : on l'élargit
  // (marges négatives) et on compense par un padding, pour laisser la place
  // à l'ombre de l'option choisie. L'espacement visible ne change pas.
  list: {
    flexGrow: 0,
    flexShrink: 1,
    marginHorizontal: -16,
    marginVertical: -14,
  },
  listContent: { gap: 6, paddingHorizontal: 16, paddingVertical: 14 },
  option: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  optionSelected: {
    backgroundImage: "linear-gradient(145deg, #2A2624, #211E1C)",
    boxShadow: shadows.upSm,
  },
  optionLabel: { ...body(600), fontSize: 16, color: colors.textSecondary },
  optionLabelSelected: { ...body(700), fontSize: 16 },
  optionRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  optionDetail: { ...display(600), fontSize: 15, color: colors.textTertiary },
  empty: {
    ...body(400),
    fontSize: 14,
    lineHeight: 20,
    color: colors.textTertiary,
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  addBand: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255,170,70,0.38)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addBandText: { ...body(600), fontSize: 15, color: colors.tabActive },
  centered: { textAlign: "center" },
  resistanceRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  resistanceField: { width: 120 },
  resistanceInput: { ...display(700), textAlign: "center" },
  resistanceUnit: { ...body(600), fontSize: 15, color: colors.textSecondary },
});
