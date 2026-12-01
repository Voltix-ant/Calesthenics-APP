import { Check, Pencil } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBands } from "@/components/bands-provider";
import { BandSelect } from "@/components/load/band-select";
import { WeightInput } from "@/components/load/weight-input";
import { FireButton } from "@/components/ui/fire-button";
import { Neu } from "@/components/ui/neu";
import { NeuTextInput } from "@/components/ui/neu-text-input";
import { ProgressIndicator } from "@/components/ui/progress-indicator";
import { rise, springPop } from "@/constants/animations";
import { body, colors, display } from "@/constants/theme";
import type { SessionStep } from "@/types/session";
import { formatLoad, loadScore, type SetLoad } from "@/utils/load";

// ---- Une ligne = une série ----

function RecapSetRow({
  step,
  value,
  load,
  isEditing,
  onChangeValue,
  onChangeLoad,
  popDelay,
}: {
  step: SessionStep;
  value: number;
  load: SetLoad;
  isEditing: boolean;
  onChangeValue: (value: number) => void;
  onChangeLoad: (load: SetLoad) => void;
  /** Délai d'apparition « à ressort » de la pastille (absent : sans animation) */
  popDelay?: number;
}) {
  const { bandById, bandResistance } = useBands();
  const unit = step.exerciseType === "reps" ? "reps" : "sec";
  const loaded = step.loadType !== "none";

  // Écart de charge avec la dernière fois (0 si inchangée ou sans charge)
  const loadDiffKg =
    loaded && step.previousLoad
      ? loadScore(step.loadType, load, bandResistance) -
        loadScore(step.loadType, step.previousLoad, bandResistance)
      : 0;

  return (
    <View style={styles.setBlock}>
      <View style={styles.setRow}>
        <Text style={styles.setLabel}>Série {step.setNumber}</Text>
        {/* Alignés sur la ligne de base du texte ; centrés quand la valeur
            devient un champ */}
        <View
          style={[styles.valueGroup, isEditing && styles.valueGroupEditing]}
        >
          {isEditing ? (
            <NeuTextInput
              variant="in-sm"
              containerStyle={styles.valueField}
              style={styles.valueInput}
              keyboardType="number-pad"
              value={value.toString()}
              onChangeText={(text) => onChangeValue(parseInt(text) || 0)}
              selectTextOnFocus
              accessibilityLabel={`Valeur série ${step.setNumber}`}
            />
          ) : (
            <Text style={styles.value}>{value}</Text>
          )}
          <Text style={styles.unit} numberOfLines={1}>
            {unit}
            {loaded && !isEditing && (
              <Text style={styles.loadText}>
                {` · ${formatLoad(step.loadType, load, bandById)}`}
              </Text>
            )}
          </Text>
        </View>
        {!isEditing && (
          <Animated.View
            entering={
              popDelay === undefined ? undefined : springPop({ delay: popDelay })
            }
          >
            <ProgressIndicator
              value={value}
              previousValue={step.previousValue}
              loadDiffKg={loadDiffKg}
            />
          </Animated.View>
        )}
      </View>

      {/* En modification, la charge a sa propre ligne sous la valeur */}
      {loaded && isEditing && (
        <View style={styles.loadRow}>
          {step.loadType === "weight" ? (
            <>
              <WeightInput
                variant="compact"
                value={load.kg}
                onChange={(kg) => onChangeLoad({ ...load, kg })}
                accessibilityLabel={`Charge série ${step.setNumber}, en kg`}
              />
              <Text style={styles.unit}>kg ajoutés</Text>
            </>
          ) : (
            <View style={styles.bandSelect}>
              <BandSelect
                size="compact"
                bandId={load.bandId}
                onChange={(bandId) => onChangeLoad({ ...load, bandId })}
                accessibilityLabel={`Élastique série ${step.setNumber}`}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

// ---- L'écran de récap ----

export function SessionRecap({
  steps,
  values,
  loads,
  onChangeValue,
  onChangeLoad,
  onSave,
  isSaving,
  title,
}: {
  steps: SessionStep[];
  values: Record<number, number>; // index de la série dans `steps` -> valeur réalisée
  loads: Record<number, SetLoad>; // index de la série -> charge réalisée
  onChangeValue: (stepIndex: number, value: number) => void;
  onChangeLoad: (stepIndex: number, load: SetLoad) => void;
  onSave: () => void;
  isSaving: boolean;
  title: string;
}) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [isEditing, setIsEditing] = useState(false);
  // Les animations d'arrivée ne jouent qu'à l'ouverture du récap, pas quand
  // les pastilles réapparaissent après une modification.
  const [hasEdited, setHasEdited] = useState(false);
  const animate = !reducedMotion && !hasEdited;

  // Regroupe les séries par bloc d'exercice : un nouveau bloc commence à chaque "série 1".
  // On garde l'index d'origine de chaque série pour pouvoir modifier `values`.
  const groups: { step: SessionStep; index: number }[][] = [];
  steps.forEach((step, index) => {
    if (step.setNumber === 1) groups.push([]);
    groups[groups.length - 1].push({ step, index });
  });

  const EditIcon = isEditing ? Check : Pencil;

  // Cascade : titre, puis chaque carte 100 ms plus tard, puis le bouton ;
  // les pastilles d'une carte surgissent ensuite (0,55 s, 0,75 s, 0,95 s…).
  const cardDelay = (i: number) => 100 * (i + 1);
  const buttonDelay = cardDelay(groups.length - 1) + 150;
  const chipDelay = (i: number) => 550 + 200 * i;

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingBottom: 36 + insets.bottom },
      ]}
    >
      <Animated.View
        style={styles.header}
        entering={animate ? rise(0) : undefined}
      >
        <Text style={styles.title} role="heading">
          {title}
        </Text>
        <Neu
          variant="up-sm"
          style={styles.editButton}
          onPress={() => {
            setHasEdited(true);
            setIsEditing((v) => !v);
          }}
        >
          <EditIcon size={16} strokeWidth={2} color={colors.fireMid} />
          <Text style={styles.editLabel}>
            {isEditing ? "Valider" : "Modifier"}
          </Text>
        </Neu>
      </Animated.View>

      {groups.map((group, groupIndex) => (
        <Animated.View
          key={group[0].index}
          entering={animate ? rise(cardDelay(groupIndex)) : undefined}
        >
          <Neu variant="up" surface="card" style={styles.card}>
            <Text style={styles.cardTitle}>{group[0].step.exerciseName}</Text>
            {group.map(({ step, index }) => (
              <RecapSetRow
                key={index}
                step={step}
                value={values[index] ?? 0}
                load={loads[index] ?? step.targetLoad}
                isEditing={isEditing}
                onChangeValue={(value) => onChangeValue(index, value)}
                onChangeLoad={(load) => onChangeLoad(index, load)}
                popDelay={animate ? chipDelay(groupIndex) : undefined}
              />
            ))}
          </Neu>
        </Animated.View>
      ))}

      <Animated.View
        style={styles.saveWrapper}
        entering={animate ? rise(buttonDelay) : undefined}
      >
        <FireButton
          label={isSaving ? "Enregistrement..." : "Enregistrer et terminer"}
          onPress={onSave}
          disabled={isSaving}
          style={[styles.saveButton, isSaving && styles.saving]}
          labelStyle={styles.saveLabel}
        />
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    // Permet au bouton (marginTop: "auto") de se caler en bas de l'écran
    // quand le récap est court
    flexGrow: 1,
    paddingTop: 28,
    paddingHorizontal: 24,
    gap: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  title: { ...display(700), fontSize: 26, lineHeight: 26 * 1.1, flexShrink: 1 },
  editButton: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  editLabel: { ...body(600), fontSize: 15 },
  card: {
    borderRadius: 24,
    paddingTop: 16,
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  cardTitle: { ...display(700), fontSize: 18, marginBottom: 6 },
  setBlock: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,236,220,0.06)",
  },
  setRow: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  // Sous le champ de la valeur (libellé 60 + écart 12)
  loadRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 72,
    paddingBottom: 10,
  },
  bandSelect: { flex: 1 },
  loadText: { ...body(600), color: colors.firstTime },
  setLabel: {
    ...body(600),
    width: 60,
    fontSize: 14,
    color: colors.textTertiary,
  },
  valueGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  valueGroupEditing: { alignItems: "center" },
  value: { ...display(700), fontSize: 20 },
  valueField: { width: 76, height: 40, borderRadius: 14 },
  valueInput: { ...display(700), fontSize: 20, textAlign: "center" },
  unit: {
    ...body(400),
    flexShrink: 1,
    fontSize: 14,
    color: colors.textSecondary,
  },
  saveWrapper: { marginTop: "auto" },
  saveButton: { height: 64, borderRadius: 22 },
  saveLabel: { fontSize: 18 },
  saving: { opacity: 0.6 },
});
