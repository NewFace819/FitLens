import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import type { SetRecord } from '../modules/history/history-model';
import { validSetValues, withBodyweightDefault, type SetValues, type TrainingSet } from '../modules/training/training-model';
import {
  cleanDurationText,
  cleanKgText,
  cleanRepsText,
  parseSetDuration,
  parseSetInput,
} from '../modules/training/set-input';
import { colors } from '../ui/theme';

/** Phones narrower than this (360 dp is common) get narrower kg/reps boxes; otherwise the
 * "last time" column is about 48 dp, which splits "Camera" and cuts off last time's numbers. */
const COMPACT_BELOW = 400;
const useCompactTable = () => useWindowDimensions().width < COMPACT_BELOW;

const durationText = (seconds: number | null | undefined) => seconds == null
  ? ''
  : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** "20 kg × 10", "Body weight × 12", "5:00", or "—" when there is no earlier set. */
export function lastTimeText(last: SetRecord | undefined): string {
  if (!last) return '—';
  if (last.durationSec !== undefined) return durationText(last.durationSec);
  return `${last.kg ? `${last.kg} kg` : 'Body weight'} × ${last.reps}`;
}

/** Round tick that completes (or undoes) a set. `title` doubles as the accessible name. */
function SetTick({ title, done, ready, disabled, onPress }: {
  title: string;
  done: boolean;
  ready: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={[styles.tick, done && styles.tickDone, !done && ready && styles.tickReady, disabled && !done && styles.tickOff]}>
      <Text style={[styles.tickMark, done && styles.tickMarkDone, !done && ready && styles.tickMarkReady]}>✓</Text>
    </Pressable>
  );
}

/** Small chip that opens Camera to count this set's reps. */
function CameraChip({ title, disabled, onPress }: { title: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={[styles.camChip, disabled && styles.tickOff]}>
      <Text style={styles.camText} numberOfLines={1} maxFontSizeMultiplier={1.2}>Camera</Text>
    </Pressable>
  );
}

/**
 * One row of the set table: set number · last time · kg · reps (or duration) · tick.
 * The tick's `title` stays "Complete set" / "Undo set" and the camera chip's "Count reps with camera",
 * so screens, tests and screen readers keep the same names as before the table layout.
 */
export default function TrainingSetRow({
  set,
  index,
  locked,
  timed,
  current = false,
  last,
  onEdit,
  onComplete,
  onUndo,
  onCamera,
}: {
  set: TrainingSet;
  index: number;
  locked: boolean;
  timed: boolean;
  /** The next set to do: highlighted. */
  current?: boolean;
  /** The same set from the last time this exercise was done. */
  last?: SetRecord;
  onEdit: (values: SetValues) => void;
  onComplete: (values: SetValues) => void;
  onUndo: () => void;
  /** Opens Camera to count this set's reps. Hidden when absent, for done or timed sets. */
  onCamera?: () => void;
}) {
  const compact = useCompactTable();
  const [kg, setKg] = useState(set.kg?.toString() ?? '');
  const [reps, setReps] = useState(set.reps?.toString() ?? '');
  const [duration, setDuration] = useState(durationText(set.durationSec));
  useEffect(() => {
    setKg(set.kg?.toString() ?? '');
  }, [set.kg]);
  useEffect(() => {
    setReps(set.reps?.toString() ?? '');
  }, [set.reps]);
  useEffect(() => {
    setDuration(text => parseSetDuration(text)?.durationSec === set.durationSec
      ? text
      : durationText(set.durationSec));
  }, [set.durationSec]);
  // A completed legacy set keeps the values originally recorded for it.
  const showDuration = timed && (!set.done || set.durationSec !== undefined);
  const parsed = showDuration ? parseSetDuration(duration) : parseSetInput(kg, reps);
  const change = (weight: string, count: string) => {
    setKg(weight);
    setReps(count);
    const values = parseSetInput(weight, count);
    if (values) onEdit(values);
  };
  const changeDuration = (text: string) => {
    setDuration(text);
    const values = parseSetDuration(text);
    if (values) onEdit(values);
  };
  // Leaving a field with a value that is still invalid (reps 0, kg over 1000, 5:60) clears it,
  // so a wrong value is never kept on screen while the saved set says something else.
  const settle = () => {
    if (parseSetInput(kg, reps)) return;
    change(parseSetInput(kg, '') ? kg : '', parseSetInput('', reps) ? reps : '');
  };
  const settleDuration = () => {
    const values = parseSetDuration(duration);
    if (!values) changeDuration('');
    // Show what was recorded: "5" is 5 seconds, so it becomes "0:05", not a "5" that reads as minutes.
    else if (values.durationSec !== null) setDuration(durationText(values.durationSec));
  };
  // Reps alone are enough: an empty kg completes as bodyweight (0 kg).
  const canComplete = parsed !== null && validSetValues(withBodyweightDefault(parsed), true);
  const editable = !locked && !set.done;
  const field = [styles.cell, compact && styles.cellCompact, set.done && styles.cellDone, current && !set.done && styles.cellCurrent];
  return (
    <View style={[styles.row, set.done && styles.rowDone, current && !set.done && styles.rowCurrent]}>
      <View style={styles.line}>
        <Text style={styles.num}>{index + 1}</Text>
        <View style={styles.lastCol}>
          <Text style={styles.last} numberOfLines={2}>{lastTimeText(last)}</Text>
          {onCamera && !set.done && !showDuration ? (
            <CameraChip title="Count reps with camera" disabled={locked} onPress={onCamera} />
          ) : null}
        </View>
        {showDuration ? (
          <TextInput
            accessibilityLabel={`Set ${index + 1} duration`}
            style={[...field, compact ? styles.durationCompact : styles.durationCell]}
            editable={editable}
            value={duration}
            placeholder="m:ss"
            placeholderTextColor={colors.faint}
            onChangeText={text => changeDuration(cleanDurationText(text))}
            onEndEditing={settleDuration}
          />
        ) : (
          <>
            <TextInput
              accessibilityLabel={`Set ${index + 1} weight in kg`}
              style={field}
              editable={editable}
              keyboardType="decimal-pad"
              value={kg}
              placeholder="0"
              placeholderTextColor={colors.faint}
              onChangeText={text => change(cleanKgText(text), reps)}
              onEndEditing={settle}
            />
            <TextInput
              accessibilityLabel={`Set ${index + 1} repetitions`}
              style={field}
              editable={editable}
              keyboardType="number-pad"
              value={reps}
              placeholder="reps"
              placeholderTextColor={colors.faint}
              onChangeText={text => change(kg, cleanRepsText(text))}
              onEndEditing={settle}
            />
          </>
        )}
        <SetTick
          title={set.done ? 'Undo set' : 'Complete set'}
          done={set.done}
          ready={canComplete}
          disabled={locked || (!set.done && !canComplete)}
          onPress={() => {
            if (set.done) onUndo();
            else if (parsed && canComplete) onComplete(parsed);
          }}
        />
      </View>
      {!parsed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {showDuration
            ? 'Enter a positive duration in seconds or m:ss.'
            : 'Enter kg from 0–1000 and whole reps from 1–999.'}
        </Text>
      ) : null}
    </View>
  );
}

/** Column titles, aligned with the row above. */
export function SetTableHeader({ timed }: { timed: boolean }) {
  const compact = useCompactTable();
  return (
    <View style={[styles.line, styles.header]}>
      <Text style={[styles.th, styles.numHead]} numberOfLines={1} maxFontSizeMultiplier={1}>SET</Text>
      <Text style={[styles.th, styles.lastCol]}>LAST TIME</Text>
      {timed ? (
        <Text style={[styles.th, styles.durationHead, compact && styles.durationCompact]}>TIME</Text>
      ) : (
        <>
          <Text style={[styles.th, styles.cellHead, compact && styles.cellHeadCompact]}>KG</Text>
          <Text style={[styles.th, styles.cellHead, compact && styles.cellHeadCompact]}>REPS</Text>
        </>
      )}
      <View style={styles.tickHead} />
    </View>
  );
}

const CELL = 62;
const CELL_COMPACT = 48;
const TICK = 40;
const styles = StyleSheet.create({
  row: { borderRadius: 14, paddingVertical: 6, paddingHorizontal: 6, gap: 4 },
  rowDone: { backgroundColor: '#EEF3EA' },
  rowCurrent: { backgroundColor: '#FFF6D9', borderWidth: 2, borderColor: colors.gold, paddingVertical: 4, paddingHorizontal: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  header: { paddingHorizontal: 6, paddingBottom: 2 },
  th: { fontSize: 10, fontWeight: '800', letterSpacing: 1.1, color: colors.faint },
  num: { width: 26, textAlign: 'center', fontSize: 15, fontWeight: '900', color: colors.ink },
  // Same width as the set number below it, but the small header font: at 15 px "SET" did not fit and wrapped.
  numHead: { width: 26, textAlign: 'center' },
  lastCol: { flex: 1, minWidth: 0, gap: 4, alignItems: 'flex-start' },
  last: { fontSize: 12, color: colors.muted },
  cell: {
    width: CELL,
    height: 42,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.background,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
    padding: 0,
  },
  cellCurrent: { backgroundColor: colors.white, borderColor: colors.gold },
  cellDone: { borderColor: 'transparent', backgroundColor: 'transparent', color: colors.accent },
  cellCompact: { width: CELL_COMPACT, fontSize: 16 },
  cellHeadCompact: { width: CELL_COMPACT },
  durationCell: { width: CELL * 2 + 8 },
  durationCompact: { width: CELL_COMPACT * 2 + 8 },
  cellHead: { width: CELL, textAlign: 'center' },
  durationHead: { width: CELL * 2 + 8, textAlign: 'center' },
  tickHead: { width: TICK },
  tick: {
    width: TICK,
    height: TICK,
    borderRadius: TICK / 2,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  tickReady: { borderWidth: 2, borderColor: colors.accent },
  tickDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  tickOff: { opacity: 0.5 },
  tickMark: { fontSize: 18, fontWeight: '900', color: colors.faint },
  tickMarkReady: { color: colors.accent },
  tickMarkDone: { color: colors.white },
  camChip: { backgroundColor: colors.accentSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  camText: { fontSize: 11, fontWeight: '800', color: colors.accent },
  error: { fontSize: 12, color: colors.danger, paddingLeft: 34 },
});
