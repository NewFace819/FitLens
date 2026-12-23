import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { toDateKey } from '../../shared/dates';
import { newId } from '../../shared/ids';
import { Activity as Entry, activityTypes, validateActivity } from './activity';
import { estimateMinutesFromSteps, stepsToDistanceKm } from './steps-distance';
import { getBodyProfile } from '../profile/body-profile';
import { activityColors as colors } from './activity-colors';
import { ActivityWheel, WheelTray } from './ActivityWheel';
import { Squircle, WorkoutGlyph } from './WorkoutCards';

const types = Object.keys(activityTypes) as Entry['type'][];
const typeLabels = types.map(type => activityTypes[type]);
const efforts = ['easy', 'steady', 'hard'] as const;
const hours = Array.from({ length: 25 }, (_, index) => `${index} hr`);
const minutes = Array.from({ length: 60 }, (_, index) => `${index} min`);
const seconds = Array.from({ length: 60 }, (_, index) => `${index} sec`);
const dateFormat = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const enterSheet = FadeInDown.duration(240).withInitialValues({
  transform: [{ translateY: 28 }],
});
const enterWheel = FadeInDown.duration(180).withInitialValues({
  transform: [{ translateY: 7 }],
});
const font = (
  weight: 'Regular' | 'Medium' | 'Semibold' | 'Bold',
  display = false,
) =>
  Platform.OS === 'android'
    ? { fontFamily: `SFPro${display ? 'Display' : 'Text'}-${weight}` }
    : {
        fontWeight: {
          Regular: '400',
          Medium: '500',
          Semibold: '600',
          Bold: '700',
        }[weight] as '400' | '500' | '600' | '700',
      };

const numberValue = (value: string) =>
  value.trim() ? Number(value.replace(',', '.')) : null;
const timeUnits = [3600, 60, 1] as const;
const durationPart = (value: number, unit: number) =>
  Math.floor(value / unit) % (unit === 3600 ? 25 : 60);

function durationText(duration: number) {
  return (
    timeUnits
      .map((unit, index) => {
        const value = durationPart(duration, unit);
        return value ? `${value} ${['hr', 'min', 'sec'][index]}` : '';
      })
      .filter(Boolean)
      .join(' ') || '0 min'
  );
}

const formatClock = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

export function ActivityScreen({
  date,
  save,
  enabled,
  onClose,
  stepsForDate,
  readCurrentSteps,
}: {
  date: string;
  save: (e: Entry) => Promise<boolean>;
  enabled: boolean;
  onClose?: () => void;
  /** Optional known step count for a given YYYY-MM-DD (from Health Connect / local cache). */
  stepsForDate?: (dayKey: string) => number | null;
  /** Optional live Health Connect reader for today's total steps. */
  readCurrentSteps?: () => Promise<number | null>;
}) {
  const [type, setType] = useState<Entry['type']>('walk');
  const [start, setStart] = useState(() => {
    const now = new Date();
    const initial = new Date(date + 'T12:00:00');
    initial.setHours(now.getHours(), now.getMinutes(), 0, 0);
    return initial;
  });
  const [duration, setDuration] = useState(0);
  const [distance, setDistance] = useState('');
  const [calories, setCalories] = useState('');
  const [name, setName] = useState('');
  const [ascent, setAscent] = useState('');
  const [note, setNote] = useState('');
  const [effort, setEffort] = useState<Entry['effort']>(null);
  const [open, setOpen] = useState<'type' | 'duration' | 'details' | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [liveRun, setLiveRun] = useState<{ startedAt: number; baseSteps: number; currentSteps: number } | null>(null);
  const [liveSec, setLiveSec] = useState(0);
  const [syncNotice, setSyncNotice] = useState('');
  const [syncing, setSyncing] = useState(false);
  const lock = useRef(false);
  const entryId = useRef<string | null>(null);
  const blocked = busy || !enabled;
  const todayKey = toDateKey(new Date());
  const isStepActivity = type === 'run' || type === 'walk';

  useEffect(() => {
    if (!liveRun) return;
    const tick = setInterval(() => {
      setLiveSec(Math.max(0, Math.floor((Date.now() - liveRun.startedAt) / 1000)));
    }, 1000);
    const poll = setInterval(() => {
      if (!readCurrentSteps) return;
      readCurrentSteps()
        .then(count => {
          if (typeof count === 'number') {
            setLiveRun(prev =>
              prev ? { ...prev, currentSteps: Math.max(prev.baseSteps, count) } : null,
            );
          }
        })
        .catch(() => {});
    }, 15000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [liveRun, readCurrentSteps]);

  async function handleUseDaySteps() {
    if (!isStepActivity) return;
    setSyncing(true);
    setSyncNotice('');
    try {
      let count: number | null = null;
      if (day === todayKey && readCurrentSteps) {
        count = await readCurrentSteps();
      }
      if (count === null && stepsForDate) {
        count = stepsForDate(day);
      }
      if (count === null || count <= 0) {
        setSyncNotice('No steps synced yet for this day. Open Steps on Home to connect Health Connect.');
        return;
      }
      const km = stepsToDistanceKm(count, type, getBodyProfile());
      setDistance(String(km));
      if (duration === 0) {
        setDuration(estimateMinutesFromSteps(count, type) * 60);
      }
      setSyncNotice(`Synced ${count.toLocaleString('en')} steps → ${km.toFixed(2)} km.`);
    } finally {
      setSyncing(false);
    }
  }

  async function startLiveTracking() {
    if (!isStepActivity || !readCurrentSteps) return;
    setSyncing(true);
    setSyncNotice('');
    try {
      const base = await readCurrentSteps();
      if (base === null) {
        setSyncNotice('Connect Health Connect in Steps first to track live distance.');
        return;
      }
      setLiveRun({ startedAt: Date.now(), baseSteps: base, currentSteps: base });
      setLiveSec(0);
    } finally {
      setSyncing(false);
    }
  }

  async function refreshLiveSteps() {
    if (!liveRun || !readCurrentSteps) return;
    setSyncing(true);
    try {
      const count = await readCurrentSteps();
      if (typeof count === 'number') {
        setLiveRun(prev =>
          prev ? { ...prev, currentSteps: Math.max(prev.baseSteps, count) } : null,
        );
      }
    } finally {
      setSyncing(false);
    }
  }

  async function stopLiveTracking() {
    if (!liveRun || !isStepActivity) return;
    setSyncing(true);
    try {
      let finalSteps = liveRun.currentSteps;
      if (readCurrentSteps) {
        const latest = await readCurrentSteps();
        if (typeof latest === 'number') {
          finalSteps = Math.max(liveRun.baseSteps, latest);
        }
      }
      const deltaSteps = Math.max(0, finalSteps - liveRun.baseSteps);
      const elapsedSec = Math.max(60, Math.round((Date.now() - liveRun.startedAt) / 1000));
      const km = stepsToDistanceKm(deltaSteps, type, getBodyProfile());
      setDuration(elapsedSec);
      if (deltaSteps > 0) {
        setDistance(String(km));
        setSyncNotice(
          `Tracked ${deltaSteps.toLocaleString('en')} steps (${km.toFixed(2)} km) in ${Math.max(1, Math.round(elapsedSec / 60))} min.`,
        );
      } else {
        setSyncNotice(
          `Tracked ${Math.max(1, Math.round(elapsedSec / 60))} min. Waiting for your phone to sync new steps to Health Connect.`,
        );
      }
      setLiveRun(null);
      setLiveSec(0);
    } finally {
      setSyncing(false);
    }
  }

  function toggle(section: NonNullable<typeof open>) {
    Keyboard.dismiss();
    setOpen(previous => (previous === section ? null : section));
  }

  function pickStart(mode: 'date' | 'time') {
    Keyboard.dismiss();
    setOpen(null);
    DateTimePickerAndroid.open({
      value: start,
      mode,
      ...(mode === 'date' ? { maximumDate: new Date() } : {}),
      onValueChange: (_event, selected) => {
        setStart(previous => {
          const next = new Date(previous);
          if (mode === 'date') {
            next.setFullYear(
              selected.getFullYear(),
              selected.getMonth(),
              selected.getDate(),
            );
            const now = new Date();
            return toDateKey(next) === toDateKey(now) && next > now
              ? now
              : next;
          }
          next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
          return next;
        });
      },
    });
  }

  async function submit() {
    if (lock.current || !enabled) return;
    const activeKcal = numberValue(calories);
    if (
      activeKcal !== null &&
      (!Number.isFinite(activeKcal) || activeKcal < 0)
    ) {
      Alert.alert('Check activity', 'Enter a valid active calorie amount.');
      return;
    }
    if (start > new Date()) {
      Alert.alert('Check activity', 'Choose a start time in the past.');
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const entry = validateActivity({
        id: entryId.current ?? (entryId.current = newId('ac')),
        type,
        name,
        date: toDateKey(start),
        durationSec: duration,
        distanceKm: type === 'other' ? null : numberValue(distance),
        elevationM:
          type === 'swim' || type === 'other' ? null : numberValue(ascent),
        ...(activeKcal === null ? {} : { activeKcal }),
        effort,
        note,
        source: 'manual',
        at: start.toISOString(),
      });
      await save(entry);
    } catch (error) {
      Alert.alert(
        'Check activity',
        error instanceof Error ? error.message : 'Please check your entries.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const day = toDateKey(start);
  const dayLabel =
    day === toDateKey(new Date()) ? 'Today' : dateFormat.format(start);
  const knownDaySteps = stepsForDate ? stepsForDate(day) : null;

  return (
    <KeyboardAvoidingView
      style={styles.frame}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <Animated.View entering={enterSheet} style={styles.page}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            testID="activity-close"
            disabled={blocked}
            onPress={() => {
              if (!lock.current) onClose?.();
            }}
            hitSlop={4}
            style={({ pressed }) => [
              styles.headerButton,
              styles.close,
              pressed && styles.pressed,
            ]}
          >
            <Svg width={19} height={19} viewBox="0 0 24 24">
              <Path
                d="m6 6 12 12M18 6 6 18"
                stroke={colors.ink}
                strokeWidth={1.65}
                strokeLinecap="round"
              />
            </Svg>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Saving activity' : 'Save activity'}
            testID="activity-save"
            disabled={blocked || duration === 0}
            onPress={submit}
            hitSlop={4}
            style={({ pressed }) => [
              styles.headerButton,
              styles.save,
              (blocked || duration === 0) && styles.inactive,
              pressed && styles.pressed,
            ]}
          >
            <WorkoutGlyph name="check" size={23} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          nestedScrollEnabled
          contentContainerStyle={styles.form}
          showsVerticalScrollIndicator={false}
        >
          <Text accessibilityRole="header" style={styles.title}>
            Add Workout
          </Text>

          <Card>
            <View style={styles.row}>
              <RowLabel text="Workout" icon={type} tint={colors.greenInk} />
              <Pill
                value={activityTypes[type]}
                label="Workout type"
                testID="activity-type"
                expanded={open === 'type'}
                onPress={() => toggle('type')}
              />
            </View>
            {open === 'type' && (
              <Animated.View entering={enterWheel}>
                <View style={styles.line} />
                <WheelTray>
                  <ActivityWheel
                    label="Workout type picker"
                    testID="activity-type-wheel"
                    textStyle={styles.wheelText}
                    count={typeLabels.length}
                    display={index => typeLabels[index]}
                    value={types.indexOf(type)}
                    onChange={index => setType(types[index])}
                  />
                </WheelTray>
              </Animated.View>
            )}
          </Card>

          {isStepActivity && (knownDaySteps !== null || readCurrentSteps) ? (
            <View style={styles.syncCard} testID="activity-steps-sync">
              <Text style={styles.syncEyebrow}>HEALTH CONNECT STEPS</Text>
              {liveRun ? (
                <>
                  <View style={styles.syncLiveRow}>
                    <View style={styles.syncStat}>
                      <Text style={styles.syncValue}>{formatClock(liveSec)}</Text>
                      <Text style={styles.syncLabel}>Time</Text>
                    </View>
                    <View style={styles.syncStat}>
                      <Text style={styles.syncValue}>
                        {Math.max(0, liveRun.currentSteps - liveRun.baseSteps).toLocaleString('en')}
                      </Text>
                      <Text style={styles.syncLabel}>Steps</Text>
                    </View>
                    <View style={styles.syncStat}>
                      <Text style={styles.syncValue}>
                        {`${stepsToDistanceKm(
                          Math.max(0, liveRun.currentSteps - liveRun.baseSteps),
                          type,
                          getBodyProfile(),
                        ).toFixed(2)} km`}
                      </Text>
                      <Text style={styles.syncLabel}>Distance</Text>
                    </View>
                  </View>
                  <View style={styles.syncActions}>
                    <Pressable
                      testID="activity-live-refresh"
                      accessibilityRole="button"
                      disabled={syncing}
                      onPress={refreshLiveSteps}
                      style={styles.syncBtnSecondary}
                    >
                      <Text style={styles.syncBtnSecondaryText}>
                        {syncing ? 'Syncing…' : 'Refresh'}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID="activity-live-stop"
                      accessibilityRole="button"
                      disabled={syncing}
                      onPress={stopLiveTracking}
                      style={styles.syncBtnPrimary}
                    >
                      <Text style={styles.syncBtnPrimaryText}>Stop & fill</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.syncCopy}>
                    {knownDaySteps !== null && knownDaySteps > 0
                      ? `${knownDaySteps.toLocaleString('en')} steps recorded · ~${stepsToDistanceKm(knownDaySteps, type, getBodyProfile()).toFixed(2)} km estimated for ${type === 'run' ? 'running' : 'walking'}.`
                      : `Sync your Health Connect steps to estimate your ${type === 'run' ? 'running' : 'walking'} distance automatically.`}
                  </Text>
                  <View style={styles.syncActions}>
                    <Pressable
                      testID="activity-use-steps"
                      accessibilityRole="button"
                      disabled={syncing}
                      onPress={handleUseDaySteps}
                      style={styles.syncBtnSecondary}
                    >
                      <Text style={styles.syncBtnSecondaryText}>
                        {syncing ? 'Syncing…' : 'Use steps'}
                      </Text>
                    </Pressable>
                    {readCurrentSteps && day === todayKey ? (
                      <Pressable
                        testID="activity-live-start"
                        accessibilityRole="button"
                        disabled={syncing}
                        onPress={startLiveTracking}
                        style={styles.syncBtnPrimary}
                      >
                        <Text style={styles.syncBtnPrimaryText}>
                          {type === 'run' ? 'Start live run' : 'Start live walk'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </>
              )}
              {syncNotice ? <Text style={styles.syncNotice}>{syncNotice}</Text> : null}
            </View>
          ) : null}

          {type !== 'other' && (
            <Card>
              <View style={styles.row}>
                <RowLabel
                  text="Distance"
                  icon="targetDistance"
                  tint={colors.blue}
                />
                <View style={styles.values}>
                  <NumericPill
                    label="Distance · km (optional)"
                    value={distance}
                    onChange={setDistance}
                  />
                  <View style={styles.pill}>
                    <Text style={styles.value}>km</Text>
                  </View>
                </View>
              </View>
            </Card>
          )}

          <Card>
            <View style={styles.row}>
              <RowLabel
                text="Duration"
                icon="targetTime"
                tint={colors.yellow}
              />
              <Pill
                value={durationText(duration)}
                label="Duration"
                testID="activity-duration"
                expanded={open === 'duration'}
                onPress={() => toggle('duration')}
              />
            </View>
            {open === 'duration' && (
              <Animated.View entering={enterWheel}>
                <View style={styles.line} />
                <WheelTray>
                  {[hours, minutes, seconds].map((labels, column) => {
                    const unit = timeUnits[column];
                    return (
                      <ActivityWheel
                        key={unit}
                        label={['Hours', 'Minutes', 'Seconds'][column]}
                        testID={
                          [
                            'activity-hours',
                            'activity-minutes',
                            'activity-seconds',
                          ][column]
                        }
                        count={labels.length}
                        display={index => labels[index]}
                        textStyle={styles.numberWheel}
                        value={durationPart(duration, unit)}
                        onChange={index =>
                          setDuration(
                            previous =>
                              previous +
                              (index - durationPart(previous, unit)) * unit,
                          )
                        }
                      />
                    );
                  })}
                </WheelTray>
              </Animated.View>
            )}
            <View style={styles.line} />
            <View style={[styles.row, styles.startRow]}>
              <Text style={styles.label}>Start</Text>
              <View style={styles.values}>
                <Pill
                  label="Start date"
                  value={dayLabel}
                  onPress={() => pickStart('date')}
                  testID="activity-date"
                />
                <Pill
                  label="Start time"
                  value={timeFormat.format(start)}
                  onPress={() => pickStart('time')}
                  testID="activity-time"
                />
              </View>
            </View>
          </Card>

          <Card>
            <View style={styles.row}>
              <RowLabel
                text="Active Calories"
                icon="targetCalories"
                tint={colors.pink}
              />
              <View style={styles.values}>
                <NumericPill
                  label="Active calories · kcal (optional)"
                  value={calories}
                  onChange={setCalories}
                />
                <View style={styles.pill}>
                  <Text style={styles.value}>kcal</Text>
                </View>
              </View>
            </View>
          </Card>

          <Card>
            <View style={[styles.row, styles.detailsRow]}>
              <Text style={styles.label}>More Details</Text>
              <Pill
                label="More Details"
                value={open === 'details' ? 'Hide' : 'Show'}
                testID="activity-details"
                expanded={open === 'details'}
                onPress={() => toggle('details')}
              />
            </View>
            {open === 'details' && (
              <View style={styles.details}>
                <Field
                  label="Name (optional)"
                  value={name}
                  onChange={setName}
                  placeholder={activityTypes[type]}
                />
                {type !== 'swim' && type !== 'other' && (
                  <Field
                    label="Ascent · m (optional)"
                    value={ascent}
                    onChange={setAscent}
                    placeholder="—"
                    numeric
                  />
                )}
                <Text style={styles.secondary}>Effort (optional)</Text>
                <View style={styles.efforts}>
                  {efforts.map(level => (
                    <Pressable
                      key={level}
                      accessibilityRole="button"
                      accessibilityState={{ selected: effort === level }}
                      onPress={() =>
                        setEffort(previous =>
                          previous === level ? null : level,
                        )
                      }
                      style={[
                        styles.pill,
                        effort === level && styles.selectedPill,
                      ]}
                    >
                      <Text style={[styles.value, styles.capitalize]}>
                        {level}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Field
                  label="Note (optional)"
                  value={note}
                  onChange={setNote}
                  placeholder="Add a note"
                  multiline
                />
              </View>
            )}
          </Card>
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <Squircle fill={colors.card} corner={25} profile="target">
      {children}
    </Squircle>
  );
}

function RowLabel({
  text,
  icon,
  tint,
}: {
  text: string;
  icon: React.ComponentProps<typeof WorkoutGlyph>['name'];
  tint: string;
}) {
  return (
    <View style={styles.rowLabel}>
      <WorkoutGlyph name={icon} color={tint} size={19} />
      <Text style={styles.label}>{text}</Text>
    </View>
  );
}

function Pill({
  label,
  value,
  onPress,
  expanded,
  testID,
}: {
  label: string;
  value: string;
  onPress: () => void;
  expanded?: boolean;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.pillButton, pressed && styles.pressed]}
    >
      <View style={[styles.pill, expanded && styles.selectedPill]}>
        <Text style={[styles.value, expanded && styles.selectedValue]}>
          {value}
        </Text>
      </View>
    </Pressable>
  );
}

function NumericPill({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <TextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      placeholder="—"
      placeholderTextColor={colors.muted}
      keyboardType="decimal-pad"
      selectTextOnFocus
      maxLength={8}
      style={[styles.pill, styles.value, styles.numeric]}
    />
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  numeric?: boolean;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.secondary}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        maxLength={multiline ? 500 : 80}
        multiline={multiline}
        style={[styles.fieldInput, multiline && styles.note]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: colors.page },
  page: { flex: 1, backgroundColor: colors.page },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: {
    backgroundColor: '#EDF1FA',
    borderColor: '#DAE3F4',
    borderWidth: StyleSheet.hairlineWidth,
  },
  save: { backgroundColor: colors.green },
  inactive: { opacity: 0.42 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  form: { gap: 11, paddingHorizontal: 16, paddingBottom: 28 },
  title: {
    ...font('Bold', true),
    fontSize: 34,
    letterSpacing: -0.65,
    color: colors.ink,
    includeFontPadding: false,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    paddingHorizontal: 14,
  },
  rowLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  label: {
    ...font('Regular'),
    flexShrink: 1,
    fontSize: 16,
    color: colors.ink,
    includeFontPadding: false,
  },
  values: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  pillButton: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  pill: {
    backgroundColor: colors.pill,
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
  },
  selectedPill: { backgroundColor: colors.selected },
  selectedValue: { color: colors.greenInk },
  value: {
    ...font('Regular'),
    fontSize: 16,
    color: colors.ink,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  numeric: { textAlign: 'center', minWidth: 49, minHeight: 36 },
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginLeft: 41,
    marginRight: 14,
  },
  startRow: { paddingLeft: 41 },
  wheelText: {
    ...font('Regular'),
    fontSize: 19,
    color: colors.ink,
    letterSpacing: -0.25,
  },
  numberWheel: {
    ...font('Regular'),
    fontSize: 17,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  detailsRow: { paddingLeft: 16 },
  details: { paddingHorizontal: 16, paddingBottom: 14, gap: 9 },
  field: { gap: 5 },
  secondary: { ...font('Medium'), fontSize: 13, color: colors.muted },
  fieldInput: {
    ...font('Regular'),
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.page,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  note: { minHeight: 66, textAlignVertical: 'top' },
  efforts: { flexDirection: 'row', gap: 8 },
  capitalize: { textTransform: 'capitalize' },
  syncCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: '#e5eddf',
    borderWidth: 1,
    borderColor: '#cfd9c6',
    gap: 10,
  },
  syncEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#365B48',
  },
  syncCopy: {
    fontSize: 13,
    lineHeight: 19,
    color: '#294638',
  },
  syncLiveRow: {
    flexDirection: 'row',
    gap: 8,
  },
  syncStat: {
    flex: 1,
    backgroundColor: '#fffdf7',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  syncValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#27362D',
    fontVariant: ['tabular-nums'],
  },
  syncLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6e7d66',
  },
  syncActions: {
    flexDirection: 'row',
    gap: 8,
  },
  syncBtnPrimary: {
    flex: 1,
    backgroundColor: '#365B48',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  syncBtnPrimaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fffef9',
  },
  syncBtnSecondary: {
    flex: 1,
    backgroundColor: '#fffdf7',
    borderWidth: 1,
    borderColor: '#cfd9c6',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
  },
  syncBtnSecondaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#294638',
  },
  syncNotice: {
    fontSize: 12,
    fontWeight: '600',
    color: '#365B48',
  },
});
