import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AppStore, Draft, ExerciseInfo, GOALS, Goal, REGIONS, Region, Session } from '../modules/workouts/types';
import type { AiSuggestion } from '../modules/workouts/ai-plan';
import { DEFAULT_PROFILE, DURATION_OPTIONS, EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS, SESSIONS_PER_WEEK_OPTIONS, type ProfilePreferencesPatch } from '../modules/profile/profile';
import { EQUIPMENT, EXPERIENCES, isOneOf, type Equipment, type Experience } from '../shared/constants';
import { SAFETY_NOTICE } from '../shared/safety';
import { Button, Chip, ConfirmDialog, Heading, Sheet } from '../ui/parts';
import ExerciseGuideButton from '../ui/exercise-guide';
import { colors } from '../ui/theme';
import { exerciseCaution, type ExerciseCautionRegions } from './WorkoutsScreen';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LABEL: Record<string, string> = {
  habit: 'Build a habit',
  strength: 'Get stronger',
  muscle: 'Build muscle',
  endurance: 'Improve stamina',
  knees: 'Knees',
  back: 'Lower back',
  wrists: 'Wrists',
  shoulders: 'Shoulders',
  ankles: 'Ankles',
  hips: 'Hips',
  dumbbells: 'Dumbbells',
  bands: 'Bands',
  mat: 'Mat',
  bench: 'Bench',
};
// Plain string formatting: no dependence on the device's Intl support or language.
const fmt = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
// Quick picks for the usual training times; any other time comes from Android's own clock dialog.
const PRESETS = [
  { label: 'Morning', time: '07:00' },
  { label: 'Noon', time: '12:00' },
  { label: 'Afternoon', time: '17:00' },
  { label: 'Evening', time: '19:00' },
] as const;
const pad = (n: number) => String(n).padStart(2, '0');
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

type PlanProps = {
  store: AppStore;
  today?: string;
  /** Opens the workout screen for a planned session (route 'Workout', param `session`). Hidden when absent. */
  onStart?: (sessionId: string) => void;
  getProfile?: () => SavedProfile;
  savePreferences?: (patch: ProfilePreferencesPatch) => Promise<boolean>;
  /** How a week changes after the check-ins of the week before (Tu's getNextWeekAdjustment). */
  getAdjustment?: (weekStart: string) => WeekAdjustment;
  /** Pain / avoided regions used to warn when picking a single exercise. */
  exerciseCautionRegions?: ExerciseCautionRegions;
  /**
   * Optional AI re-arrangement of the on-device draft (Gemini via the backend). Resolves null on any
   * failure, and the on-device draft stays. Absent = AI suggestions are off.
   */
  suggest?: (draft: Draft, experience: Experience) => Promise<AiSuggestion | null>;
  /** Weekly allowance for `suggest`: how many are left now, and the weekly total. */
  aiLimit?: { left: () => number; perWeek: number };
};

/** AI state for the draft preview: off, waiting, arranged by AI, or kept on the on-device rules. */
type AiState =
  | { status: 'off' | 'loading' | 'rules' | 'limit' }
  | { status: 'ai'; summary: string; reasons: Record<string, string> };

/** The profile fields Plan reads. Loosely typed: values are checked here and again in the draft model. */
type SavedProfile = {
  goal?: string;
  experience?: string;
  daysPerWeek?: number;
  minutes?: number;
  equipment?: readonly string[];
  avoidRegions?: readonly string[];
  trainingPlanConfigured?: true;
};

/** The parts of Tu's NextWeekAdjustment Plan reads. */
export type WeekAdjustment = {
  /** -0.3 … +0.1, passed to generateDraft. */
  loadAdjust: number;
  /** Why, in a short general sentence, e.g. "Last week felt very hard (average effort 9.5/10)." */
  message?: string;
  /** Areas with pain reported last week: avoided for this one week only (never written to the profile). */
  avoidRegions?: readonly string[];
};

/** What the draft changed, shown after Tu's reason. */
const ADJUST_EFFECT: Record<'pain' | 'hard' | 'easy', string> = {
  pain: 'This week has one session fewer and shorter workouts.',
  hard: 'This week’s workouts are a bit shorter.',
  easy: 'This week’s workouts are a bit longer.',
};
/** Used when no reason sentence comes with the adjustment. */
const ADJUST_FALLBACK: Record<'pain' | 'hard' | 'easy', string> = {
  pain: 'You reported pain last week.',
  hard: 'Last week felt hard.',
  easy: 'Last week felt easy.',
};

/** One line under "Your suggested week": why the week changed, then what changed. */
export function adjustNote(reason: 'pain' | 'hard' | 'easy', message?: string): string {
  return `${message?.trim() || ADJUST_FALLBACK[reason]} ${ADJUST_EFFECT[reason]}`;
}

export default function PlanScreen({ store, today, onStart, getProfile, savePreferences, getAdjustment, exerciseCautionRegions, suggest, aiLimit }: PlanProps) {
  const todayStr = today ?? store.todayStr();
  const thisWeek = store.weekStartOf(todayStr) as string;
  const [week, setWeek] = useState(thisWeek);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [addDate, setAddDate] = useState<string | null>(null);
  const [selected, setSelected] = useState<Session | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState<string | null>(null);
  // "Build your own": exercises in the order they were ticked, plus an optional name.
  const [addTab, setAddTab] = useState<'saved' | 'exercise' | 'build'>('saved');
  const [exerciseQuery, setExerciseQuery] = useState('');
  const [pendingExercise, setPendingExercise] = useState<{ ex: ExerciseInfo; date: string; summary: string } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [comboName, setComboName] = useState('');
  const [editError, setEditError] = useState('');
  const [build, setBuild] = useState(false);
  const [goal, setGoal] = useState<Goal>('habit');
  const [experience, setExperience] = useState<Experience>(DEFAULT_PROFILE.experience);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [days, setDays] = useState<2 | 3 | 4 | 5>(3);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [avoid, setAvoid] = useState<Region[]>([]);
  // Areas from the profile cannot be unticked here; only the profile changes them (safety rule, contract §9).
  const [lockedAvoid, setLockedAvoid] = useState<Region[]>([]);
  // Areas with pain last week: ticked and locked for this week only.
  const [painAvoid, setPainAvoid] = useState<Region[]>([]);
  const [adjustMessage, setAdjustMessage] = useState<string | undefined>();
  const [minutes, setMinutes] = useState(30);
  const [savedMinutes, setSavedMinutes] = useState<number>(DEFAULT_PROFILE.minutes);
  const [applyError, setApplyError] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const applying = useRef(false);
  // undefined = still answering questions, null = no safe plan, Draft = preview
  const [draft, setDraft] = useState<Draft | null | undefined>(undefined);
  const [ai, setAi] = useState<AiState>({ status: 'off' });
  // AI suggestions left this week (null = no weekly limit / AI off). Re-read after each AI answer.
  const [aiLeft, setAiLeft] = useState<number | null>(() => (suggest && aiLimit ? aiLimit.left() : null));
  // Bumped whenever the draft is replaced, applied or dropped, so a late AI answer is ignored.
  const aiRequest = useRef(0);
  /** Shows the on-device draft at once, then lets the AI re-arrange it if that is switched on. */
  const showDraft = (next: Draft | null | undefined, level: Experience) => {
    const id = ++aiRequest.current;
    setDraft(next);
    if (!next || !suggest) {
      setAi({ status: 'off' });
      return;
    }
    if (aiLimit && aiLimit.left() <= 0) {
      setAiLeft(0);
      setAi({ status: 'limit' });
      return;
    }
    setAi({ status: 'loading' });
    suggest(next, level)
      .then(result => {
        if (aiLimit) setAiLeft(aiLimit.left());
        if (id !== aiRequest.current) return;
        if (result) {
          setDraft(result.draft);
          setAi({ status: 'ai', summary: result.summary, reasons: result.reasons });
        } else {
          setAi({ status: 'rules' });
        }
      })
      .catch(() => {
        if (id === aiRequest.current) setAi({ status: 'rules' });
      });
  };

  const dates = useMemo(() => store.weekDates(week), [store, week]);
  // `version` changes after every edit so the list is read again.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sessions = useMemo(() => store.getWeekSchedule(week), [store, week, version]);
  const bump = useCallback(() => setVersion(v => v + 1), []);
  const titleOf = (id: string) => store.getWorkout(id)?.title ?? 'Workout no longer available';
  const label =
    week === thisWeek ? 'This week' : week === store.addDays(thisWeek, 7) ? 'Next week' : `Week of ${fmt(week)}`;

  const add = (workoutId: string, targetDate = addDate) => {
    if (!targetDate) {
      return;
    }
    const r = store.addSession({ workoutId, date: targetDate, time: null });
    closeAdd();
    setMessage(r.ok ? `Added ${titleOf(workoutId)}.` : 'Couldn’t add this workout.');
    bump();
  };

  const openSession = (s: Session) => {
    setSelected(s);
    setEditDate(s.date);
    setEditTime(s.time);
    setEditError('');
  };
  // Android clock dialog in 24-hour mode, so the result never depends on the phone's 12/24-hour setting.
  const pickOtherTime = () => {
    const base = new Date();
    if (editTime) base.setHours(Number(editTime.slice(0, 2)), Number(editTime.slice(3)), 0, 0);
    DateTimePickerAndroid.open({
      value: base,
      mode: 'time',
      is24Hour: true,
      onChange: (event, date) => {
        if (event.type === 'set' && date) setEditTime(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
      },
    });
  };
  const closeAdd = () => {
    setAddDate(null);
    setAddTab('saved');
    setExerciseQuery('');
    setPicked([]);
    setComboName('');
  };
  const addSingleExercise = (ex: ExerciseInfo, targetDate = addDate) => {
    if (!targetDate) return;
    const existing = store
      .listWorkouts()
      .find(
        w =>
          w.source === 'custom' &&
          w.title === ex.name &&
          w.items.length === 1 &&
          w.items[0].exerciseId === ex.id,
      );
    const workout =
      existing ??
      store.createWorkout({
        title: ex.name,
        items: [{ exerciseId: ex.id, sets: ex.defaults.sets, reps: ex.defaults.reps, rest: ex.defaults.rest }],
      });
    if (!workout) {
      setMessage('Couldn’t add this exercise.');
      return;
    }
    add(workout.id, targetDate);
  };
  // Saves the ticked exercises as your own workout (so it can be picked again later) and plans it.
  const addCombo = () => {
    const w = store.createWorkout({
      title: comboName.trim() || 'My combo',
      items: picked.map(exerciseId => ({ exerciseId })),
    });
    if (!w) {
      setMessage('Couldn’t save this combination.');
      closeAdd();
      return;
    }
    add(w.id);
  };
  const saveEdits = () => {
    if (!selected) {
      return;
    }
    const r = store.updateSession(selected.id, { date: editDate, time: editTime });
    if (!r.ok) {
      setEditError(
        r.reason === 'conflict' ? 'You already have a workout at that time on that day.' : 'Couldn’t save these changes.',
      );
      return;
    }
    setSelected(null);
    setMessage('Saved.');
    bump();
  };

  const copy = () => {
    const r = store.copyWeek(week, store.addDays(week, 7) as string);
    setMessage(
      !r.ok
        ? 'Couldn’t copy this week.'
        : r.created.length
          ? `Copied ${r.created.length} ${r.created.length === 1 ? 'session' : 'sessions'} to next week.`
          : 'Nothing new to copy.',
    );
  };

  const startFromProfile = () => {
    const p = getProfile?.() ?? {};
    const savedGoal = GOALS.includes(p.goal as Goal) ? (p.goal as Goal) : DEFAULT_PROFILE.goal;
    const d = Number(p.daysPerWeek);
    const savedDays = (Number.isInteger(d) && d >= 2 && d <= 5 ? d : d > 5 ? 5 : d === 1 ? 2 : 3) as 2 | 3 | 4 | 5;
    const savedEquipment = (Array.isArray(p.equipment) ? p.equipment : [])
      .filter((value): value is Equipment => isOneOf(EQUIPMENT, value));
    const asRegions = (list: unknown) =>
      (Array.isArray(list) ? list : []).filter((r): r is Region => REGIONS.includes(r as Region));
    const savedAvoid = asRegions(p.avoidRegions);
    const adjustment = getAdjustment?.(week);
    const pain = asRegions(adjustment?.avoidRegions).filter(r => !savedAvoid.includes(r));
    const locked = [...savedAvoid, ...pain];
    setPainAvoid(pain);
    setAdjustMessage(adjustment?.message);
    const duration = typeof p.minutes === 'number' && Number.isFinite(p.minutes) && p.minutes > 0
      ? p.minutes
      : DEFAULT_PROFILE.minutes;
    setGoal(savedGoal);
    const savedExperience = isOneOf(EXPERIENCES, p.experience) ? p.experience : DEFAULT_PROFILE.experience;
    setExperience(savedExperience);
    setExperienceOpen(false);
    setDays(savedDays);
    setEquipment(savedEquipment);
    setLockedAvoid(locked);
    setAvoid(locked);
    setMinutes(duration);
    setSavedMinutes(duration);
    setApplyError('');
    showDraft(p.trainingPlanConfigured === true
      ? store.generateDraft(
        { goal: savedGoal, daysPerWeek: savedDays, minutes: duration, equipment: savedEquipment, avoidRegions: locked },
        week,
        adjustment?.loadAdjust ?? 0,
      )
      : undefined, savedExperience);
  };
  const toggleAvoid = (r: Region) => {
    if (!lockedAvoid.includes(r)) {
      setAvoid(toggle(avoid, r));
    }
  };
  const preview = () => {
    const adjustment = getAdjustment?.(week);
    setAdjustMessage(adjustment?.message);
    showDraft(
      store.generateDraft(
        { goal, daysPerWeek: days, minutes, equipment, avoidRegions: [...new Set([...lockedAvoid, ...avoid])] },
        week,
        adjustment?.loadAdjust ?? 0,
      ),
      experience,
    );
  };
  const apply = async () => {
    if (!draft || applying.current) {
      return;
    }
    applying.current = true;
    aiRequest.current++; // the user chose this version; a late AI answer must not replace it
    setIsApplying(true);
    setApplyError('');
    try {
      const result = store.applyDraft(draft);
      if (!result.ok) {
        setApplyError('Couldn’t apply this plan. Please try again.');
        return;
      }
      bump();
      if (savePreferences && !(await savePreferences({
        goal,
        experience,
        daysPerWeek: days,
        minutes,
        equipment,
        avoidRegions: avoid.filter(region => !painAvoid.includes(region)),
        trainingPlanConfigured: true,
      }))) {
        setApplyError('Your plan was applied, but your preferences couldn’t be saved. Please try again.');
        return;
      }
      setBuild(false);
      setMessage(result.added
        ? `Added ${result.added} ${result.added === 1 ? 'session' : 'sessions'} to your week.`
        : 'Those sessions are already in your plan.');
    } finally {
      applying.current = false;
      setIsApplying(false);
    }
  };

  const workouts = store.listWorkouts();
  const ordered = [...workouts.filter(w => w.source === 'custom'), ...workouts.filter(w => w.source === 'template')];

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Heading eyebrow="FITLENS / PLAN" title="Your week" />
      <View style={styles.weekNav}>
        <Pressable
          testID="prev-week"
          accessibilityRole="button"
          accessibilityLabel="Previous week"
          style={styles.arrow}
          onPress={() => setWeek(store.addDays(week, -7) as string)}>
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <View style={styles.weekMid}>
          <Text style={styles.weekLabel} testID="week-label">
            {label}
          </Text>
          <Text style={styles.weekRange}>
            {fmt(dates[0])} – {fmt(dates[6])}
          </Text>
        </View>
        <Pressable
          testID="next-week"
          accessibilityRole="button"
          accessibilityLabel="Next week"
          style={styles.arrow}
          onPress={() => setWeek(store.addDays(week, 7) as string)}>
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button
            label="Build my week"
            onPress={() => {
              startFromProfile();
              setBuild(true);
            }}
            testID="build-week"
          />
        </View>
        <View style={styles.flex}>
          <Button
            kind="secondary"
            label="Copy to next week"
            onPress={copy}
            disabled={sessions.length === 0}
            testID="copy-week"
          />
        </View>
      </View>
      <Text style={styles.status} accessibilityLiveRegion="polite" testID="plan-status">
        {message}
      </Text>
      {sessions.length === 0 && (
        <View style={styles.emptyWeek} testID="plan-empty">
          <Text style={styles.emptyWeekTitle}>Nothing planned for this week yet</Text>
          <Text style={styles.emptyWeekText}>
            Tap Build my week for a suggested week based on your profile, or use + to add a workout on a day.
          </Text>
        </View>
      )}

      {dates.map((date, i) => {
        const mine = sessions.filter(s => s.date === date);
        return (
          <View key={date} style={[styles.day, date === todayStr && styles.dayToday]} testID={`day-${date}`}>
            <View style={styles.dayHead}>
              <View style={styles.dayTitleRow}>
                <Text style={styles.dayTitle}>
                  {DAYS[i]} <Text style={styles.dayDate}>{fmt(date)}</Text>
                </Text>
                {date === todayStr && (
                  <View style={styles.todayPill} testID="today-badge">
                    <Text style={styles.todayPillText}>Today</Text>
                  </View>
                )}
              </View>
              <Pressable
                testID={`add-${date}`}
                accessibilityRole="button"
                accessibilityLabel={`Add a workout on ${DAYS[i]} ${fmt(date)}`}
                style={styles.add}
                onPress={() => setAddDate(date)}>
                <Text style={styles.addText}>+</Text>
              </Pressable>
            </View>
            {mine.length === 0 && <Text style={styles.empty}>Rest day. Add something if you feel like it.</Text>}
            {mine.map(s => (
              <Pressable
                key={s.id}
                testID={`session-${s.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${titleOf(s.workoutId)} on ${DAYS[i]}`}
                style={[styles.session, s.status === 'done' && styles.done]}
                onPress={() => openSession(s)}>
                <View>
                  <Text style={styles.sessionTitle}>{titleOf(s.workoutId)}</Text>
                  <Text style={styles.sessionMeta}>
                    {s.time ? `${s.time} · ` : 'No time set · '}
                    {s.status === 'done' ? 'Done' : 'Planned'}
                  </Text>
                </View>
                <Text style={styles.sessionMeta}>›</Text>
              </Pressable>
            ))}
          </View>
        );
      })}

      <Sheet visible={addDate !== null} title="Add a workout" onClose={closeAdd}>
        <View style={[styles.chips, styles.tabs]}>
          <Chip testID="add-tab-saved" label="Saved workouts" selected={addTab === 'saved'} onPress={() => setAddTab('saved')} />
          <Chip testID="add-tab-exercise" label="Quick exercise" selected={addTab === 'exercise'} onPress={() => setAddTab('exercise')} />
          <Chip testID="add-tab-build" label="Build your own" selected={addTab === 'build'} onPress={() => setAddTab('build')} />
        </View>
        {addTab === 'saved' ? (
          <ScrollView>
            {ordered.map(w => (
              <Pressable
                key={w.id}
                testID={`pick-${w.id}`}
                accessibilityRole="button"
                style={styles.pick}
                onPress={() => add(w.id)}>
                <Text style={styles.sessionTitle}>
                  {w.title}
                  {w.source === 'custom' ? ' (yours)' : ''}
                </Text>
                <Text style={styles.sessionMeta}>
                  {w.items.length} exercises · about {store.estimateMinutes(w)} min
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : addTab === 'exercise' ? (
          <View style={styles.stack}>
            <TextInput
              testID="plan-exercise-search"
              accessibilityLabel="Search exercises"
              style={styles.input}
              value={exerciseQuery}
              onChangeText={setExerciseQuery}
              placeholder="Search exercises..."
              placeholderTextColor={colors.muted}
            />
            <ScrollView style={styles.exerciseList} keyboardShouldPersistTaps="handled">
              {store
                .listExercises()
                .filter(ex => {
                  const q = exerciseQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    ex.name.toLowerCase().includes(q) ||
                    ex.equipment.some(eq => eq.toLowerCase().includes(q))
                  );
                })
                .map(ex => {
                  const warn = exerciseCaution(ex, exerciseCautionRegions);
                  const choose = () => {
                    if (warn && addDate) {
                      const target = addDate;
                      setAddDate(null);
                      setPendingExercise({ ex, date: target, summary: warn.summary });
                      return;
                    }
                    addSingleExercise(ex);
                  };
                  return (
                    <View key={ex.id} style={styles.pickRow}>
                      <Pressable
                        testID={`plan-ex-${ex.id}`}
                        accessibilityRole="button"
                        style={styles.flex}
                        onPress={choose}>
                        <Text style={styles.sessionTitle}>{ex.name}</Text>
                        <Text style={styles.sessionMeta}>
                          {ex.defaults.sets} × {ex.defaults.reps} ·{' '}
                          {ex.equipment.length ? ex.equipment.join(', ') : 'No equipment'}
                        </Text>
                        {warn && (
                          <Text style={styles.caution} testID={`plan-ex-caution-${ex.id}`}>
                            ⚠ {warn.summary}
                          </Text>
                        )}
                      </Pressable>
                      <ExerciseGuideButton exerciseId={ex.id} testID={`plan-ex-guide-${ex.id}`} />
                    </View>
                  );
                })}
            </ScrollView>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.stack} keyboardShouldPersistTaps="handled">
            <Text style={styles.sessionMeta}>
              Tick exercises in the order you want to do them. They are saved as your own workout.
            </Text>
            <View style={styles.chips}>
              {store.listExercises().map(e => {
                const at = picked.indexOf(e.id);
                return (
                  <Chip
                    key={e.id}
                    testID={`combo-${e.id}`}
                    label={at >= 0 ? `${at + 1}. ${e.name}` : e.name}
                    selected={at >= 0}
                    onPress={() => setPicked(toggle(picked, e.id))}
                  />
                );
              })}
            </View>
            <Text style={styles.group}>Name (optional)</Text>
            <TextInput
              testID="combo-name"
              accessibilityLabel="Name for this combination"
              style={styles.input}
              value={comboName}
              onChangeText={setComboName}
              placeholder="My combo"
              placeholderTextColor={colors.muted}
              maxLength={40}
            />
            <Button
              testID="combo-add"
              label={picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'exercise' : 'exercises'}` : 'Pick at least one exercise'}
              disabled={picked.length === 0}
              onPress={addCombo}
            />
          </ScrollView>
        )}
      </Sheet>

      <ConfirmDialog
        visible={pendingExercise !== null}
        eyebrow="HEADS UP"
        title="Heads up for your body"
        message={
          pendingExercise
            ? `${pendingExercise.ex.name} ${pendingExercise.summary.toLowerCase()}.`
            : ''
        }
        note={SAFETY_NOTICE}
        cancelLabel="Cancel"
        confirmLabel="Add anyway"
        tone="caution"
        cancelTestID="plan-caution-cancel"
        confirmTestID="plan-caution-confirm"
        onCancel={() => {
          const prevDate = pendingExercise?.date ?? null;
          setPendingExercise(null);
          if (prevDate) {
            setAddDate(prevDate);
            setAddTab('exercise');
          }
        }}
        onConfirm={() => {
          const pending = pendingExercise;
          setPendingExercise(null);
          if (pending) addSingleExercise(pending.ex, pending.date);
        }}
      />

      <Sheet
        visible={selected !== null}
        title={selected ? titleOf(selected.workoutId) : ''}
        onClose={() => setSelected(null)}>
        <ScrollView contentContainerStyle={styles.stack}>
          <Text style={styles.group}>Day</Text>
          <View style={styles.chips}>
            {dates.map((d, i) => (
              <Chip key={d} testID={`day-chip-${d}`} label={`${DAYS[i]} ${fmt(d)}`} selected={editDate === d} onPress={() => setEditDate(d)} />
            ))}
          </View>
          <Text style={styles.group}>Time (optional)</Text>
          <View style={styles.chips}>
            <Chip testID="time-none" label="No time" selected={editTime === null} onPress={() => setEditTime(null)} />
            {PRESETS.map(p => (
              <Chip
                key={p.time}
                testID={`time-${p.time}`}
                label={`${p.label} ${p.time}`}
                selected={editTime === p.time}
                onPress={() => setEditTime(p.time)}
              />
            ))}
            <Chip
              testID="time-other"
              label={editTime !== null && !PRESETS.some(p => p.time === editTime) ? `${editTime} · Change` : 'Other time…'}
              selected={editTime !== null && !PRESETS.some(p => p.time === editTime)}
              onPress={pickOtherTime}
            />
          </View>
          {editError !== '' && (
            <Text style={styles.error} testID="edit-error">
              {editError}
            </Text>
          )}
          {selected && selected.status === 'planned' && onStart && store.getWorkout(selected.workoutId) && (
            <Button
              label="Start workout"
              testID="start-session"
              onPress={() => {
                const id = selected.id;
                setSelected(null);
                onStart(id);
              }}
            />
          )}
          <Button label="Save changes" testID="save-session" onPress={saveEdits} />
          {selected && selected.status !== 'done' && (
            <Button
              kind="secondary"
              label="Mark as done"
              testID="mark-done"
              onPress={() => {
                store.markSessionDone(selected.id);
                setSelected(null);
                setMessage('Marked as done.');
                bump();
              }}
            />
          )}
          {selected && (
            <Button
              kind="danger"
              label="Remove from plan"
              testID="remove-session"
              onPress={() => {
                store.removeSession(selected.id);
                setSelected(null);
                setMessage('Removed from your plan.');
                bump();
              }}
            />
          )}
        </ScrollView>
      </Sheet>

      <Sheet visible={build} title="Build my week" onClose={() => { if (!applying.current) setBuild(false); }}>
        <ScrollView>
          {draft === undefined ? (
            <View style={styles.stack}>
              <Text style={styles.group}>Goal</Text>
              <View style={styles.chips}>
                {GOALS.map(g => (
                  <Chip key={g} testID={`goal-${g}`} label={LABEL[g]} selected={goal === g} onPress={() => setGoal(g)} />
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: experienceOpen }}
                accessibilityLabel={`Experience level, ${EXPERIENCE_OPTIONS.find(option => option.value === experience)?.title}`}
                onPress={() => setExperienceOpen(open => !open)}
                style={styles.experienceRow}
                testID="experience-picker"
              >
                <Text style={styles.group}>Experience level</Text>
                <Text style={styles.group}>{EXPERIENCE_OPTIONS.find(option => option.value === experience)?.title} ›</Text>
              </Pressable>
              {experienceOpen && (
                <View style={styles.chips}>
                  {EXPERIENCE_OPTIONS.map(option => (
                    <Chip
                      key={option.value}
                      label={option.title}
                      selected={experience === option.value}
                      onPress={() => { setExperience(option.value); setExperienceOpen(false); }}
                      testID={`experience-${option.value}`}
                    />
                  ))}
                </View>
              )}
              <Text style={styles.group}>Days per week</Text>
              <View style={styles.chips}>
                {SESSIONS_PER_WEEK_OPTIONS.map(n => (
                  <Chip key={n} testID={`days-${n}`} label={String(n)} selected={days === n} onPress={() => setDays(n)} />
                ))}
              </View>
              <Text style={styles.group}>Minutes per workout</Text>
              <View style={styles.chips}>
                {[...new Set([...DURATION_OPTIONS, savedMinutes])].sort((a, b) => a - b).map(duration => (
                  <Chip
                    key={duration}
                    label={`${duration} min`}
                    selected={minutes === duration}
                    onPress={() => setMinutes(duration)}
                    testID={`duration-${duration}`}
                  />
                ))}
              </View>
              <Text style={styles.group}>Equipment you have</Text>
              <View style={styles.chips}>
                {EQUIPMENT_OPTIONS.map(({ value: e }) => (
                  <Chip
                    key={e}
                    testID={`equip-${e}`}
                    label={LABEL[e]}
                    selected={equipment.includes(e)}
                    onPress={() => setEquipment(toggle(equipment, e))}
                  />
                ))}
              </View>
              <Text style={styles.group}>Areas to go easy on</Text>
              <View style={styles.chips}>
                {REGIONS.map(r => (
                  <Chip
                    key={r}
                    testID={`avoid-${r}`}
                    label={LABEL[r]}
                    selected={avoid.includes(r)}
                    onPress={() => toggleAvoid(r)}
                  />
                ))}
              </View>
              {lockedAvoid.length > painAvoid.length && (
                <Text style={styles.sessionMeta} testID="avoid-locked-note">
                  Areas from your profile stay ticked. Change them in your profile.
                </Text>
              )}
              {painAvoid.length > 0 && (
                <Text style={styles.sessionMeta} testID="avoid-pain-note">
                  You reported pain in {painAvoid.map(r => LABEL[r].toLowerCase()).join(', ')} last week, so this week goes easy on{' '}
                  {painAvoid.length === 1 ? 'it' : 'them'}.
                </Text>
              )}
              {aiLeft !== null && aiLimit && (
                <Text style={styles.sessionMeta} testID="ai-uses-left">
                  {aiLeft > 0
                    ? `AI suggestions left this week: ${aiLeft} of ${aiLimit.perWeek}`
                    : 'This week’s AI suggestions are used up. Preview still builds a week with FitLens’s own rules. AI is back on Monday.'}
                </Text>
              )}
              <Button label="Preview" onPress={preview} testID="preview-draft" />
            </View>
          ) : (
            <View style={styles.stack}>
              <Text style={styles.group}>Your suggested week</Text>
              {draft?.adjust?.reason && (
                <Text style={styles.sessionMeta} testID="draft-adjust-note">
                  {adjustNote(draft.adjust.reason, adjustMessage)}
                </Text>
              )}
              {ai.status === 'loading' && (
                <Text style={styles.sessionMeta} testID="draft-ai-loading">
                  FitLens AI is arranging your week…
                </Text>
              )}
              {ai.status === 'limit' && aiLimit && (
                <Text style={styles.sessionMeta} testID="draft-ai-limit">
                  You’ve used this week’s {aiLimit.perWeek} AI suggestions, so this week comes from FitLens’s own rules. AI is back on Monday.
                </Text>
              )}
              {ai.status === 'ai' && (
                <View style={styles.aiNote} testID="draft-ai-summary">
                  <Text style={styles.aiLabel}>ARRANGED BY FITLENS AI</Text>
                  <Text style={styles.sessionMeta}>{ai.summary}</Text>
                </View>
              )}
              {draft === null ? (
                <Text style={styles.sessionMeta} testID="draft-empty">
                  We couldn’t find a safe set of workouts for those answers. Try fewer areas to avoid, or add equipment.
                </Text>
              ) : (
                draft.sessions.map(s => (
                  <View key={s.date} style={styles.pick}>
                    <Text style={styles.sessionTitle}>
                      {DAYS[dates.indexOf(s.date)]} · {fmt(s.date)}
                    </Text>
                    <Text style={styles.sessionMeta} testID="draft-row">
                      {titleOf(s.workoutId)}
                    </Text>
                    {ai.status === 'ai' && ai.reasons[s.date] ? (
                      <Text style={styles.aiReason} testID="draft-ai-reason">{ai.reasons[s.date]}</Text>
                    ) : null}
                  </View>
                ))
              )}
              {applyError ? <Text accessibilityRole="alert" style={styles.error}>{applyError}</Text> : null}
              {draft !== null && <Button label="Use this plan" onPress={apply} disabled={isApplying} testID="apply-draft" />}
              <Button
                kind="secondary"
                label="Change answers"
                onPress={() => { setApplyError(''); showDraft(undefined, experience); }}
                disabled={isApplying}
                testID="change-draft-answers"
              />
            </View>
          )}
        </ScrollView>
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  aiNote: { gap: 4, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  aiLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: colors.accent },
  aiReason: { fontSize: 12, color: colors.muted, fontStyle: 'italic' },
  page: { padding: 20, paddingBottom: 40, gap: 10 },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekMid: { alignItems: 'center' },
  weekLabel: { fontSize: 17, fontWeight: '900', color: colors.ink },
  weekRange: { fontSize: 12, fontWeight: '700', color: colors.muted },
  arrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { fontSize: 22, fontWeight: '900', color: colors.ink },
  actions: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  status: { minHeight: 20, fontSize: 13, fontWeight: '700', color: '#51705f' },
  day: { backgroundColor: colors.card, borderWidth: 1, borderColor: '#e0e6d6', borderRadius: 20, padding: 12, gap: 6 },
  dayToday: { borderColor: colors.accent, borderWidth: 2, backgroundColor: '#f3f7ee' },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayTitle: { fontSize: 15, fontWeight: '900', color: colors.ink },
  dayDate: { fontSize: 12, fontWeight: '700', color: colors.muted },
  todayPill: { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  todayPillText: { fontSize: 11, fontWeight: '800', color: colors.white },
  add: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#9db7a6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 18, fontWeight: '900', color: colors.ink },
  empty: { fontSize: 13, fontWeight: '700', color: '#8a9d92' },
  emptyWeek: { backgroundColor: colors.accentSoft, borderRadius: 16, padding: 14, gap: 4 },
  emptyWeekTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  emptyWeekText: { fontSize: 13, fontWeight: '600', color: colors.muted, lineHeight: 18 },
  session: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: 14,
    padding: 10,
  },
  done: { opacity: 0.6 },
  sessionTitle: { fontSize: 14, fontWeight: '800', color: colors.ink },
  sessionMeta: { fontSize: 12, fontWeight: '700', color: colors.muted },
  pick: { backgroundColor: colors.accentSoft, borderRadius: 14, padding: 12, marginBottom: 6 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.accentSoft,
    borderRadius: 14,
    padding: 12,
    marginBottom: 6,
  },
  exerciseList: { maxHeight: 320 },
  caution: { fontSize: 12, fontWeight: '800', color: '#9e472a', marginTop: 4 },
  stack: { gap: 10 },
  error: { fontSize: 13, fontWeight: '700', color: colors.danger },
  group: { fontSize: 13, fontWeight: '800', color: colors.ink },
  experienceRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabs: { marginBottom: 10 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: colors.card,
  },
});
