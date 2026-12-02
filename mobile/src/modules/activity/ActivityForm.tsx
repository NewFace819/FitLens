import { newId } from '../../shared/ids';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Alert,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Activity as Entry, activityTypes, validateActivity } from './activity';
import { estimateMinutesFromSteps, stepsToDistanceKm } from './steps-distance';
import Svg, { Path, Circle } from 'react-native-svg';
import { Button } from '../home/primitives';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { addDays, toDateKey } from '../../shared/dates';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Mon, Dec 1" without depending on the phone's language settings. */
const dayText = (key: string) => {
  const d = new Date(key + 'T12:00:00');
  return `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
};
const formatClock = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

export function ActivityScreen({
  date,
  save,
  enabled,
  stepsForDate,
  readCurrentSteps,
}: {
  date: string;
  save: (e: Entry) => Promise<boolean>;
  enabled: boolean;
  /** Optional known step count for a given YYYY-MM-DD (from Health Connect / local cache). */
  stepsForDate?: (dayKey: string) => number | null;
  /** Optional live Health Connect reader for today's total steps. */
  readCurrentSteps?: () => Promise<number | null>;
}) {
  const [type, setType] = useState<Entry['type']>('walk'),
    [name, setName] = useState(''),
    [day, setDay] = useState(date),
    [minutes, setMinutes] = useState(''),
    [distance, setDistance] = useState(''),
    [ascent, setAscent] = useState(''),
    [note, setNote] = useState(''),
    [effort, setEffort] = useState<Entry['effort']>(null),
    [busy, setBusy] = useState(false),
    [liveRun, setLiveRun] = useState<{ startedAt: number; baseSteps: number; currentSteps: number } | null>(null),
    [liveSec, setLiveSec] = useState(0),
    [syncNotice, setSyncNotice] = useState(''),
    [syncing, setSyncing] = useState(false);
  const lock = useRef(false);
  const entryId = useRef<string | null>(null);
  const todayKey = toDateKey(new Date());
  const isStepActivity = type === 'run' || type === 'walk';
  const knownDaySteps = stepsForDate ? stepsForDate(day) : null;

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

  const applyStepsEstimate = (stepCount: number, mode: 'run' | 'walk', elapsedMin?: number) => {
    const km = stepsToDistanceKm(stepCount, mode);
    if (km > 0) setDistance(String(km));
    if (elapsedMin !== undefined && elapsedMin > 0) {
      setMinutes(String(elapsedMin));
    } else if (!minutes.trim() && stepCount > 0) {
      setMinutes(String(estimateMinutesFromSteps(stepCount, mode)));
    }
    setSyncNotice(
      `Synced ${stepCount.toLocaleString('en')} steps (~${km.toFixed(2)} km). You can adjust before saving.`,
    );
  };

  const handleUseDaySteps = async () => {
    if (!isStepActivity || syncing) return;
    setSyncing(true);
    setSyncNotice('');
    try {
      let count = knownDaySteps;
      if (day === todayKey && readCurrentSteps) {
        const fresh = await readCurrentSteps();
        if (typeof fresh === 'number') count = fresh;
      }
      if (count !== null && count > 0) {
        applyStepsEstimate(count, type);
      } else {
        setSyncNotice('No steps synced from Health Connect for this day yet.');
      }
    } catch {
      setSyncNotice('Couldn’t read steps from Health Connect right now.');
    } finally {
      setSyncing(false);
    }
  };

  const startLiveTracking = async () => {
    if (!isStepActivity || !readCurrentSteps || syncing) return;
    setSyncing(true);
    setSyncNotice('');
    try {
      const base = (await readCurrentSteps()) ?? knownDaySteps ?? 0;
      setDay(todayKey);
      setLiveSec(0);
      setLiveRun({ startedAt: Date.now(), baseSteps: base, currentSteps: base });
    } catch {
      setSyncNotice('Connect Health Connect first to track live steps.');
    } finally {
      setSyncing(false);
    }
  };

  const refreshLiveSteps = async () => {
    if (!liveRun || !readCurrentSteps || syncing) return;
    setSyncing(true);
    try {
      const fresh = await readCurrentSteps();
      if (typeof fresh === 'number') {
        setLiveRun(prev =>
          prev ? { ...prev, currentSteps: Math.max(prev.baseSteps, fresh) } : null,
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  const stopLiveTracking = async () => {
    if (!liveRun || !isStepActivity) return;
    setSyncing(true);
    let latest = liveRun.currentSteps;
    try {
      if (readCurrentSteps) {
        const fresh = await readCurrentSteps();
        if (typeof fresh === 'number') latest = Math.max(liveRun.baseSteps, fresh);
      }
    } finally {
      setSyncing(false);
    }
    const deltaSteps = Math.max(0, latest - liveRun.baseSteps);
    const elapsedMin = Math.max(1, Math.round((Date.now() - liveRun.startedAt) / 60000));
    setLiveRun(null);
    applyStepsEstimate(deltaSteps, type, elapsedMin);
  };
  async function submit() {
    if (lock.current || !enabled) return;
    lock.current = true;
    setBusy(true);
    try {
      const e = validateActivity({
        id: entryId.current ?? (entryId.current = newId('ac')),
        type,
        name,
        date: day,
        durationSec: Number(minutes) * 60,
        distanceKm: distance.trim() ? Number(distance) : null,
        elevationM: ascent.trim() ? Number(ascent) : null,
        note,
        effort,
        source: 'manual',
        at: new Date().toISOString(),
      });
      await save(e);
    } catch (err) {
      Alert.alert(
        'Check activity',
        err instanceof Error ? err.message : 'Please check your entries.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={f.page}>
      <Text style={f.eyebrow}>YOUR MOVEMENT</Text>
      <Text style={f.title}>Log activity</Text>
      <Text style={f.description}>
        A walk, a ride, a little time for yourself.
      </Text>
      <View style={f.types}>
        {Object.entries(activityTypes).map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: type === key }}
            onPress={() => setType(key as Entry['type'])}
            style={[f.type, type === key && f.typeSelected]}
          >
            <ActivityGlyph
              type={key}
              color={type === key ? '#fff9ec' : '#5b7355'}
            />
            <Text style={[f.typeLabel, type === key && { color: '#fff9ec' }]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {isStepActivity && (knownDaySteps !== null || readCurrentSteps) ? (
        <View style={f.syncCard} testID="activity-steps-sync">
          <Text style={f.syncEyebrow}>HEALTH CONNECT STEPS</Text>
          {liveRun ? (
            <>
              <View style={f.syncLiveRow}>
                <View style={f.syncStat}>
                  <Text style={f.syncValue}>{formatClock(liveSec)}</Text>
                  <Text style={f.syncLabel}>Time</Text>
                </View>
                <View style={f.syncStat}>
                  <Text style={f.syncValue}>
                    {Math.max(0, liveRun.currentSteps - liveRun.baseSteps).toLocaleString('en')}
                  </Text>
                  <Text style={f.syncLabel}>Steps</Text>
                </View>
                <View style={f.syncStat}>
                  <Text style={f.syncValue}>
                    {`${stepsToDistanceKm(
                      Math.max(0, liveRun.currentSteps - liveRun.baseSteps),
                      type,
                    ).toFixed(2)} km`}
                  </Text>
                  <Text style={f.syncLabel}>Distance</Text>
                </View>
              </View>
              <View style={f.syncActions}>
                <Pressable
                  testID="activity-live-refresh"
                  accessibilityRole="button"
                  disabled={syncing}
                  onPress={refreshLiveSteps}
                  style={f.syncBtnSecondary}
                >
                  <Text style={f.syncBtnSecondaryText}>
                    {syncing ? 'Syncing…' : 'Refresh'}
                  </Text>
                </Pressable>
                <Pressable
                  testID="activity-live-stop"
                  accessibilityRole="button"
                  disabled={syncing}
                  onPress={stopLiveTracking}
                  style={f.syncBtnPrimary}
                >
                  <Text style={f.syncBtnPrimaryText}>Stop & fill</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={f.syncCopy}>
                {knownDaySteps !== null && knownDaySteps > 0
                  ? `${knownDaySteps.toLocaleString('en')} steps recorded · ~${stepsToDistanceKm(knownDaySteps, type).toFixed(2)} km estimated for ${type === 'run' ? 'running' : 'walking'}.`
                  : `Sync your Health Connect steps to estimate your ${type === 'run' ? 'running' : 'walking'} distance automatically.`}
              </Text>
              <View style={f.syncActions}>
                <Pressable
                  testID="activity-use-steps"
                  accessibilityRole="button"
                  disabled={syncing}
                  onPress={handleUseDaySteps}
                  style={f.syncBtnSecondary}
                >
                  <Text style={f.syncBtnSecondaryText}>
                    {syncing ? 'Syncing…' : 'Use steps'}
                  </Text>
                </Pressable>
                {readCurrentSteps && day === todayKey ? (
                  <Pressable
                    testID="activity-live-start"
                    accessibilityRole="button"
                    disabled={syncing}
                    onPress={startLiveTracking}
                    style={f.syncBtnPrimary}
                  >
                    <Text style={f.syncBtnPrimaryText}>
                      {type === 'run' ? 'Start live run' : 'Start live walk'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </>
          )}
          {syncNotice ? <Text style={f.syncNotice}>{syncNotice}</Text> : null}
        </View>
      ) : null}
      <View style={f.section}>
        <Text style={f.sectionTitle}>The essentials</Text>
        <Field
          label="Name (optional)"
          value={name}
          onChange={setName}
          placeholder={activityTypes[type]}
        />
        <DayPicker value={day} onChange={setDay} />
        <View style={f.row}>
          <View style={{ flex: 1 }}>
            <Field
              label="Duration · minutes"
              value={minutes}
              onChange={setMinutes}
              placeholder="30"
              numeric
            />
          </View>
          {type !== 'other' && (
            <View style={{ flex: 1 }}>
              <Field
                label="Distance · km (optional)"
                value={distance}
                onChange={setDistance}
                placeholder="—"
                numeric
              />
            </View>
          )}
        </View>
        {!['swim', 'other'].includes(type) && (
          <Field
            label="Ascent · m (optional)"
            value={ascent}
            onChange={setAscent}
            placeholder="—"
            numeric
          />
        )}
      </View>
      <View style={f.section}>
        <Text style={f.sectionTitle}>How did it feel?</Text>
        <Text style={f.optional}>Effort · optional</Text>
        <View style={f.efforts}>
          {(['easy', 'steady', 'hard'] as const).map((e, index) => (
            <Pressable
              key={e}
              accessibilityRole="button"
              accessibilityLabel={e}
              accessibilityState={{ selected: effort === e }}
              onPress={() => setEffort(effort === e ? null : e)}
              style={[
                f.effort,
                effort === e && {
                  backgroundColor: '#e3ead9',
                  borderColor: '#82917a',
                },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: 3,
                  height: 18,
                }}
              >
                {[0, 1, 2].map(n => (
                  <View
                    key={n}
                    style={{
                      width: 4,
                      height: 7 + n * 5,
                      borderRadius: 2,
                      backgroundColor: n <= index ? '#6b815d' : '#dce2d5',
                    }}
                  />
                ))}
              </View>
              <Text style={f.effortLabel}>
                {e.charAt(0).toUpperCase() + e.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Field
          label="Note (optional)"
          value={note}
          onChange={setNote}
          placeholder="A few words about your movement…"
          multiline
        />
      </View>
      <Button
        disabled={busy || !enabled}
        label={busy ? 'Saving…' : 'Save activity'}
        onPress={submit}
      />
      <Text style={f.footer}>Every little movement counts.</Text>
    </View>
  );
}
/** Today / Yesterday / Other day… instead of typing YYYY-MM-DD. Future days can't be picked. */
function DayPicker({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  const today = toDateKey(new Date());
  const yesterday = addDays(today, -1);
  const other = value !== today && value !== yesterday;
  const pickOther = () => {
    DateTimePickerAndroid.open({
      value: new Date(value + 'T12:00:00'),
      mode: 'date',
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(toDateKey(date));
      },
    });
  };
  const chip = (label: string, selected: boolean, onPress: () => void, testID: string) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[f.dayChip, selected && f.dayChipOn]}>
      <Text style={[f.dayChipText, selected && f.dayChipTextOn]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 7 }}>
      <Text style={f.label}>When</Text>
      <View style={f.dayRow}>
        {chip('Today', value === today, () => onChange(today), 'activity-day-today')}
        {chip('Yesterday', value === yesterday, () => onChange(yesterday), 'activity-day-yesterday')}
        {chip(other ? dayText(value) : 'Other day…', other, pickOther, 'activity-day-other')}
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric = false,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  numeric?: boolean;
  multiline?: boolean;
}) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={f.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9aa58e"
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        multiline={multiline}
        maxLength={multiline ? 500 : 80}
        style={[
          f.input,
          multiline && { minHeight: 90, textAlignVertical: 'top' },
        ]}
      />
    </View>
  );
}
function ActivityGlyph({ type, color }: { type: string; color: string }) {
  return (
    <Svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {type === 'cycle' ? (
        <>
          <Circle cx={5} cy={17} r={4} />
          <Circle cx={19} cy={17} r={4} />
          <Path d="m5 17 5-10 5 10H5l6-6h6l2 6M8 7h4m2-3h3l2 5" />
        </>
      ) : type === 'swim' ? (
        <>
          <Circle cx={17} cy={6} r={2} />
          <Path d="m3 13 6-7 5 5-3 3M2 17q3-3 6 0t6 0t6 0M2 21q3-3 6 0t6 0t6 0" />
        </>
      ) : type === 'other' ? (
        <Path d="M3 12h4l3-7 4 14 3-7h4" />
      ) : (
        <>
          <Circle cx={14} cy={4} r={2} />
          <Path
            d={
              type === 'run'
                ? 'm8 8 5-1 3 5 5 1M13 7l-3 7-6-1m6 1 4 3-2 5M5 8l3 1'
                : 'm6 12 5-5 4 5 4 1M11 8l-1 8-4 5m4-5 6 6'
            }
          />
        </>
      )}
    </Svg>
  );
}
const f = StyleSheet.create({
  dayRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: '#cdd6c5', backgroundColor: '#fffdf7' },
  dayChipOn: { backgroundColor: '#29483b', borderColor: '#29483b' },
  dayChipText: { fontSize: 14, fontWeight: '700', color: '#294638' },
  dayChipTextOn: { color: '#fff9ec' },
  page: { gap: 20 },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.8,
    fontWeight: '700',
    color: '#7b886f',
  },
  title: {
    fontSize: 31,
    lineHeight: 36,
    fontWeight: '600',
    letterSpacing: -0.8,
    color: '#294638',
    marginTop: -10,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: '#71806a',
    marginTop: -10,
  },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: {
    minWidth: 92,
    flexGrow: 1,
    flexBasis: '29%',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 20,
    backgroundColor: '#e9eddf',
    borderWidth: 1,
    borderColor: '#e1e6d7',
    alignItems: 'center',
    gap: 9,
  },
  typeSelected: { backgroundColor: '#29483b', borderColor: '#29483b' },
  typeLabel: { fontSize: 12, fontWeight: '600', color: '#4f6447' },
  section: {
    borderRadius: 24,
    padding: 18,
    backgroundColor: '#eeefe7',
    gap: 16,
  },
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
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#344d3d' },
  label: { fontSize: 11, fontWeight: '600', color: '#6e7d66' },
  input: {
    borderWidth: 1,
    borderColor: '#dce2d5',
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    color: '#294638',
    backgroundColor: '#fffef9',
    minHeight: 48,
  },
  row: { flexDirection: 'row', gap: 12 },
  optional: { fontSize: 11, color: '#7d886f', marginTop: -8 },
  efforts: { flexDirection: 'row', gap: 8 },
  effort: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dce2d5',
    backgroundColor: '#f7f6f2',
    padding: 13,
    alignItems: 'center',
    gap: 10,
  },
  effortLabel: { fontSize: 12, color: '#52634e' },
  footer: {
    fontSize: 11,
    color: '#8a947e',
    textAlign: 'center',
    paddingBottom: 8,
  },
});
