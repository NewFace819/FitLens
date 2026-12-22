import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AppStore, Draft, ExerciseInfo, GOALS, Goal, Light, REGIONS, Region, Session, SessionDose } from '../modules/workouts/types';
import type { AiSuggestion } from '../modules/workouts/ai-plan';
import { DEFAULT_PROFILE, DURATION_OPTIONS, EQUIPMENT_OPTIONS, EXPERIENCE_OPTIONS, SESSIONS_PER_WEEK_OPTIONS, type ProfilePreferencesPatch } from '../modules/profile/profile';
import { EQUIPMENT, EXPERIENCES, isOneOf, type Equipment, type Experience } from '../shared/constants';
import { SAFETY_NOTICE } from '../shared/safety';
import { Button, Chip, ConfirmDialog, Sheet } from '../ui/parts';
import { BodyMap } from '../ui/body-map';
import { bodyAreas, plainLabels, weekMuscles, workoutMuscles } from '../modules/workouts/plan-muscles';
import type { BodyGender } from '../modules/insights/anatomy-paths';
import { bodyModel } from '../modules/profile/body-profile';
import { subscribe } from '../shared/storage';
import ExerciseGuideButton from '../ui/exercise-guide';
import { ExerciseFilterBar, LevelBadge } from '../ui/exercise-filter-bar';
import { EMPTY_FILTER, exerciseFilterable, filterExercises, type ExerciseFilter } from '../modules/workouts/exercise-filter';
import { colors, levelEdge } from '../ui/theme';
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
  bands: 'Resistance Bands',
  mat: 'Exercise Mat',
  bench: 'Workout Bench',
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
// Same body figure the user picked in Insights > Training Focus (key owned by insights/TrainingFocusView.tsx).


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
  /** Open the Build my week questions right away (end of onboarding, Home's "Plan your week"). */
  openBuilder?: boolean;
  /** Called once the questions were opened, so the request is not repeated. */
  onBuilderOpened?: () => void;
  /** Called after Build my week adds timed sessions, so their reminders can be switched on. */
  onTimedPlan?: () => void;
  /** Opens the workout library (browse, create and edit workouts, train something extra). Card hidden when absent. */
  onOpenLibrary?: () => void;
  /**
   * True when a saved workout in History completed this session. Such a session is undone by deleting
   * that workout (History keeps Plan in step), so the sheet offers no "Mark as not done" for it.
   * Absent = every done session counts as recorded (safe default).
   */
  sessionHasWorkout?: (sessionId: string) => boolean;
};

/**
 * Sessions on the same day whose estimated time overlaps [time, time + minutes). A session with no
 * time never overlaps. Used to warn, not to refuse: the schedule model only refuses the same minute.
 */
export function overlappingSessions(
  sessions: readonly Session[],
  target: { id: string | null; date: string; time: string | null; minutes: number },
  minutesOf: (session: Session) => number,
): Session[] {
  if (target.time === null) return [];
  const at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const start = at(target.time);
  const end = start + Math.max(1, target.minutes);
  return sessions.filter(s => {
    if (s.id === target.id || s.date !== target.date || s.time === null || s.status === 'skipped') return false;
    const otherStart = at(s.time);
    return otherStart < end && start < otherStart + Math.max(1, minutesOf(s));
  });
}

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
  trainingTime?: string | null;
};

/** Build my week's time when the user never picked one: a time is needed for reminders to fire. */
const DEFAULT_TRAINING_TIME = '19:00';
const isTime = (t: unknown): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** The parts of Tu's NextWeekAdjustment Plan reads. */
export type WeekAdjustment = {
  /** -0.3 … +0.1, passed to generateDraft. */
  loadAdjust: number;
  /** Why, in a short general sentence, e.g. "Last week felt very hard (average effort 9.5/10)." */
  message?: string;
  /** Areas with pain reported last week: avoided for this one week only (never written to the profile). */
  avoidRegions?: readonly string[];
};

/** Sets taken off each session after a hard (1) or pain (2) week; the same rule as draft-model.js lightFor. */
export const lightOf = (reason: 'pain' | 'hard' | 'easy' | null | undefined): Light | undefined =>
  reason === 'pain' ? 2 : reason === 'hard' ? 1 : undefined;

/** What really changed in this draft, so the sentence is true for this week (not just for the reason). */
export type AdjustFacts = {
  /** Pain week: the week really has one session fewer (not when the user already trains 2 days). */
  fewerSessions: boolean;
  /** How the workouts got lighter: sets dropped, timed blocks shortened (walk, cardio), or some of each. */
  dose: 'sets' | 'timed' | 'mixed';
  /** The workouts also lost sets that were there only to fill the chosen minutes, so it is more than one or two sets. */
  fewer?: boolean;
  /** Easy week: the planned minutes really went up compared with a normal week. */
  longer: boolean;
};
const DEFAULT_FACTS: AdjustFacts = { fewerSessions: true, dose: 'sets', longer: true };

/** What the draft changed, shown after Tu's reason. '' = nothing changed, so no note. */
export function adjustEffect(reason: 'pain' | 'hard' | 'easy', facts: AdjustFacts = DEFAULT_FACTS): string {
  if (reason === 'easy') return facts.longer ? 'This week’s workouts are a bit longer.' : '';
  const sets = facts.fewer ? 'fewer sets' : reason === 'pain' ? 'two sets less' : 'one set less';
  const change =
    facts.dose === 'sets' ? `has ${sets}`
    : facts.dose === 'timed' ? 'is a few minutes shorter'
    : `has ${sets} or is a few minutes shorter`;
  if (reason === 'pain' && facts.fewerSessions) return `This week has one session fewer, and each workout ${change}.`;
  return `Each workout this week ${change}.`;
}
/** Used when no reason sentence comes with the adjustment. */
const ADJUST_FALLBACK: Record<'pain' | 'hard' | 'easy', string> = {
  pain: 'You reported pain last week.',
  hard: 'Last week felt hard.',
  easy: 'Last week felt easy.',
};

/** One line under "Your suggested week": why the week changed, then what changed. */
export function adjustNote(reason: 'pain' | 'hard' | 'easy', message?: string, facts?: AdjustFacts): string {
  const effect = adjustEffect(reason, facts);
  return effect ? `${message?.trim() || ADJUST_FALLBACK[reason]} ${effect}` : '';
}

export default function PlanScreen({ store, today, onStart, getProfile, savePreferences, getAdjustment, exerciseCautionRegions, suggest, aiLimit, openBuilder, onBuilderOpened, onTimedPlan, onOpenLibrary, sessionHasWorkout }: PlanProps) {
  const todayStr = today ?? store.todayStr();
  const thisWeek = store.weekStartOf(todayStr) as string;
  const [week, setWeek] = useState(thisWeek);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState('');
  // Status messages are short-lived, like a toast.
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [gender, setGender] = useState<BodyGender>(bodyModel);
  useEffect(() => subscribe(() => setGender(bodyModel())), []);
  // Planned sessions already in next week; set while asking whether to replace them.
  const [replaceCount, setReplaceCount] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Session | null>(null);
  const [addDate, setAddDate] = useState<string | null>(null);
  const [selected, setSelected] = useState<Session | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState<string | null>(null);
  // "Build your own": exercises in the order they were ticked, plus an optional name.
  const [addTab, setAddTab] = useState<'saved' | 'exercise' | 'build'>('saved');
  const [savedQuery, setSavedQuery] = useState('');
  const [exerciseFilter, setExerciseFilter] = useState<ExerciseFilter>(EMPTY_FILTER);
  const exerciseAvoid = [...(exerciseCautionRegions?.profile ?? []), ...(exerciseCautionRegions?.recentPain ?? [])];
  const [comboQuery, setComboQuery] = useState('');
  const [pendingExercise, setPendingExercise] = useState<{ ex: ExerciseInfo; date: string; summary: string } | null>(null);
  const [pendingWorkout, setPendingWorkout] = useState<{ id: string; title: string; date: string; summary: string } | null>(null);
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
  // Usual training time for every session the builder adds (null = no set time, so no reminders).
  const [trainTime, setTrainTime] = useState<string | null>(DEFAULT_TRAINING_TIME);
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
  const pickTime = (current: string | null, onPick: (time: string) => void) => {
    const base = new Date();
    if (current) base.setHours(Number(current.slice(0, 2)), Number(current.slice(3)), 0, 0);
    DateTimePickerAndroid.open({
      value: base,
      mode: 'time',
      is24Hour: true,
      onChange: (event, date) => {
        if (event.type === 'set' && date) onPick(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
      },
    });
  };
  const pickOtherTime = () => pickTime(editTime, setEditTime);
  const closeAdd = () => {
    setAddDate(null);
    setAddTab('saved');
    setSavedQuery('');
    setExerciseFilter(EMPTY_FILTER);
    setComboQuery('');
    setPicked([]);
    setComboName('');
  };
  // A saved workout gets the same body warning as a single exercise, from the areas all its exercises load.
  const workoutCaution = (items: readonly { exerciseId: string }[]) => {
    const byId = new Map(store.listExercises().map(ex => [ex.id, ex] as const));
    const regions = [...new Set(items.flatMap(it => byId.get(it.exerciseId)?.regions ?? []))];
    return exerciseCaution({ regions }, exerciseCautionRegions);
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

  const nextWeek = store.addDays(week, 7) as string;
  /** Copy this week onto next week. Next week ends up matching this one: its planned sessions are replaced. */
  const runCopy = () => {
    setReplaceCount(null);
    const r = store.copyWeek(week, nextWeek, { replace: true, fromDate: todayStr });
    if (!r.ok) {
      setMessage('Couldn’t copy this week.');
      return;
    }
    bump();
    const n = r.created.length;
    setMessage(
      n
        ? `Copied ${n} ${n === 1 ? 'session' : 'sessions'} to next week${r.removed ? `, replacing ${r.removed} planned` : ''}.`
        : 'Nothing to copy.',
    );
  };
  const copy = () => {
    const planned = store.getWeekSchedule(nextWeek).filter(s => s.status === 'planned' && s.date >= todayStr).length;
    if (planned > 0) setReplaceCount(planned);
    else runCopy();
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
    const savedTime = p.trainingTime === null ? null : isTime(p.trainingTime) ? p.trainingTime : DEFAULT_TRAINING_TIME;
    setTrainTime(savedTime);
    setApplyError('');
    showDraft(p.trainingPlanConfigured === true
      ? store.generateDraft(
        { goal: savedGoal, experience: savedExperience, daysPerWeek: savedDays, minutes: duration, equipment: savedEquipment, avoidRegions: locked },
        week,
        adjustment?.loadAdjust ?? 0,
        { fromDate: todayStr, time: savedTime },
      )
      : undefined, savedExperience);
  };
  const toggleAvoid = (r: Region) => {
    if (!lockedAvoid.includes(r)) {
      setAvoid(toggle(avoid, r));
    }
  };
  /** Days already over are never planned (fromDate), so a plan built midweek starts today, not last Monday. */
  const preview = (target: string = week) => {
    const adjustment = getAdjustment?.(target);
    setAdjustMessage(adjustment?.message);
    showDraft(
      store.generateDraft(
        { goal, experience, daysPerWeek: days, minutes, equipment, avoidRegions: [...new Set([...lockedAvoid, ...avoid])] },
        target,
        adjustment?.loadAdjust ?? 0,
        { fromDate: todayStr, time: trainTime },
      ),
      experience,
    );
  };
  /** Late in the week only a few days are left: build next week instead, with the same answers. */
  const planNextWeekInstead = () => {
    const target = store.addDays(week, 7) as string;
    setApplyError('');
    setWeek(target);
    preview(target);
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
      // The suggested week replaces what is still planned in that week (done sessions stay), like Copy week.
      // One write: if saving fails, the old plan is still there.
      const result = store.applyDraft(draft, { replace: true });
      const replaced = result.removed ?? 0;
      if (!result.ok) {
        setApplyError('Couldn’t apply this plan. Please try again.');
        return;
      }
      bump();
      if (draft.sessions.some(s => s.time)) onTimedPlan?.();
      if (savePreferences && !(await savePreferences({
        goal,
        experience,
        daysPerWeek: days,
        minutes,
        equipment,
        avoidRegions: avoid.filter(region => !painAvoid.includes(region)),
        trainingPlanConfigured: true,
        trainingTime: trainTime,
      }))) {
        setApplyError('Your plan was applied, but your preferences couldn’t be saved. Please try again.');
        return;
      }
      setBuild(false);
      setMessage(result.added
        ? `Added ${result.added} ${result.added === 1 ? 'session' : 'sessions'} to your week${replaced ? `, replacing ${replaced} planned` : ''}.`
        : 'Those sessions are already in your plan.');
    } finally {
      applying.current = false;
      setIsApplying(false);
    }
  };

  const workouts = store.listWorkouts();
  const ordered = [...workouts.filter(w => w.source === 'custom'), ...workouts.filter(w => w.source === 'template')];

  const counted = sessions.filter(s => s.status !== 'skipped');
  const doneCount = counted.filter(s => s.status === 'done').length;
  /** Minutes as the session will really run: longer to fill the chosen minutes (`extra`), fewer sets after a hard or pain week (`light`). */
  const minutesOf = (session: SessionDose & { workoutId: string }) => {
    const w = store.getWorkout(session.workoutId);
    return w ? store.estimateMinutes(store.sessionWorkout(w, session)) : 0;
  };
  const plannedMinutes = counted.reduce((n, s) => n + minutesOf(s), 0);
  // The draft's note: what really changed in this week (see AdjustFacts).
  const draftLight = lightOf(draft?.adjust?.reason);
  // A lighter week is short on purpose and has its own note.
  const draftShort =
    !!draft && !draftLight && draft.sessions.some(s => minutesOf(s) < draft.adjust.minutes * 0.75);
  const adjustText = useMemo(() => {
    const reason = draft?.adjust?.reason;
    if (!draft || !reason) return '';
    const mins = (s: Draft['sessions'][number]) => {
      const w = store.getWorkout(s.workoutId);
      return w ? store.estimateMinutes(store.sessionWorkout(w, s)) : 0;
    };
    const total = (d: Draft) => d.sessions.reduce((n, s) => n + mins(s), 0);
    const setsOf = (w: { items: { sets: number }[] }) => w.items.reduce((n, i) => n + i.sets, 0);
    const kinds = new Set(draft.sessions.map(s => {
      const w = store.getWorkout(s.workoutId);
      return w && setsOf(store.lightenWorkout(w, draftLight)) < setsOf(w) ? 'sets' : 'timed';
    }));
    const normal = store.generateDraft(draft.profile, draft.weekStart, 0, { fromDate: todayStr, time: draft.sessions[0]?.time ?? null });
    return adjustNote(reason, adjustMessage, {
      fewerSessions: draft.adjust.daysPerWeek < draft.profile.daysPerWeek,
      dose: kinds.size > 1 ? 'mixed' : kinds.has('timed') ? 'timed' : 'sets',
      fewer: !!normal && normal.sessions.some(s => s.extra),
      longer: !!normal && total(draft) > total(normal),
    });
  }, [draft, draftLight, adjustMessage, store, todayStr]);
  const overlaps = selected
    ? overlappingSessions(
        store.getWeekSchedule(store.weekStartOf(editDate) ?? week),
        { id: selected.id, date: editDate, time: editTime, minutes: minutesOf(selected) },
        minutesOf,
      )
    : [];
  const weekFocus = weekMuscles(store, sessions);
  const lastWeek = store.addDays(week, -7) as string;
  const lastWeekHasPlan = store.getWeekSchedule(lastWeek).length > 0;
  const plannedInWeek = sessions.filter(s => s.status === 'planned').length;
  const selectedMuscles = selected ? workoutMuscles(store, selected.workoutId) : null;
  const openBuilderNow = () => {
    setMenuOpen(false);
    startFromProfile();
    setBuild(true);
  };
  useEffect(() => {
    if (!openBuilder) return;
    openBuilderNow();
    onBuilderOpened?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openBuilder]);
  const copyLastWeek = () => {
    // Days already over get nothing: a planned session there could never be started.
    const r = store.copyWeek(lastWeek, week, { replace: true, fromDate: todayStr });
    bump();
    setMessage(
      !r.ok
        ? 'Couldn’t copy last week.'
        : r.created.length
          ? `Copied ${r.created.length} ${r.created.length === 1 ? 'session' : 'sessions'} from last week.`
          : 'Nothing to copy.',
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.weekNav}>
        <View style={styles.weekLeft}>
          <Pressable
            testID="prev-week"
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            hitSlop={8}
            onPress={() => setWeek(store.addDays(week, -7) as string)}>
            <Text style={styles.arrowText}>‹</Text>
          </Pressable>
          <Text style={styles.weekLabel} testID="week-label">
            {label}
          </Text>
          <Pressable
            testID="next-week"
            accessibilityRole="button"
            accessibilityLabel="Next week"
            hitSlop={8}
            onPress={() => setWeek(store.addDays(week, 7) as string)}>
            <Text style={styles.arrowText}>›</Text>
          </Pressable>
        </View>
        <Pressable
          testID="week-menu"
          accessibilityRole="button"
          accessibilityLabel="Week options"
          hitSlop={8}
          onPress={() => setMenuOpen(true)}>
          <Text style={styles.menuDots}>•••</Text>
        </Pressable>
      </View>
      <Text style={styles.weekRange} testID="week-summary">
        {`${fmt(dates[0])} – ${fmt(dates[6])} · ${
          counted.length ? `${doneCount} of ${counted.length} done · ${plannedMinutes} min planned` : 'nothing planned yet'
        }`}
      </Text>
      {counted.length > 0 && (
        <View style={styles.progress}>
          {counted.map((s, i) => (
            <View key={s.id} style={[styles.progressSeg, i < doneCount && styles.progressOn]} />
          ))}
        </View>
      )}
      {message !== '' && (
        <Text style={styles.status} accessibilityLiveRegion="polite" testID="plan-status">
          {message}
        </Text>
      )}

      {sessions.length === 0 ? (
        <View style={styles.hero} testID="plan-empty">
          <Text style={styles.heroTitle}>Plan this week in a minute</Text>
          <Text style={styles.heroText}>Answer a few questions and get workouts that fit your goal and time.</Text>
          <Button label="Build my week" onPress={openBuilderNow} testID="build-week" />
          {lastWeekHasPlan && (
            <Pressable testID="copy-last-week" accessibilityRole="button" onPress={copyLastWeek} style={styles.heroLink}>
              <Text style={styles.link}>Copy last week instead</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.focus} testID="week-muscles">
          <Text style={styles.focusTitle}>This week works</Text>
          <Text style={styles.focusHint}>Darker = more sets planned for that muscle</Text>
          <BodyMap levels={weekFocus.levels} height={170} gender={gender} untrained={weekFocus.untouched} />
          {weekFocus.untouched.length > 0 && (
            <Text style={styles.untouched} testID="week-untouched">
              {`Blue areas get no work this week: ${bodyAreas(weekFocus.untouched).join(', ')}.`}
            </Text>
          )}
        </View>
      )}

      {dates.map((date, i) => {
        const mine = sessions.filter(s => s.date === date);
        const isToday = date === todayStr;
        const addButton = (
          <Pressable
            testID={`add-${date}`}
            accessibilityRole="button"
            accessibilityLabel={`Add a workout on ${DAYS[i]} ${fmt(date)}`}
            hitSlop={8}
            style={styles.add}
            onPress={() => setAddDate(date)}>
            <Text style={styles.addText}>+</Text>
          </Pressable>
        );
        if (mine.length === 0) {
          return (
            <View key={date} style={styles.restRow} testID={`day-${date}`}>
              <Text style={[styles.restDay, isToday && styles.restToday]}>
                {DAYS[i]} {Number(date.slice(8, 10))}
              </Text>
              <Text style={styles.restText}>{isToday ? 'Today · Rest' : 'Rest'}</Text>
              {isToday && (
                <Text testID="today-badge" style={styles.srOnly}>
                  Today
                </Text>
              )}
              {date >= todayStr && addButton}
            </View>
          );
        }
        return (
          <View key={date} style={styles.dayGroup} testID={`day-${date}`}>
            {mine.map((s, k) => {
              const m = workoutMuscles(store, s.workoutId);
              const mainNames = plainLabels(m.main);
              const extra = Math.max(0, mainNames.length - 2) + plainLabels(m.support).filter(n => !mainNames.includes(n)).length;
              const canStart = isToday && s.status === 'planned' && !!onStart && !!store.getWorkout(s.workoutId);
              const mins = minutesOf(s);
              return (
                <Pressable
                  key={s.id}
                  testID={`session-${s.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${titleOf(s.workoutId)} on ${DAYS[i]}`}
                  style={[styles.card, isToday && s.status === 'planned' && styles.cardToday]}
                  onPress={() => openSession(s)}>
                  <View style={styles.dateCol}>
                    {k === 0 && (
                      <>
                        <Text style={styles.dateDay}>{DAYS[i]}</Text>
                        <Text style={styles.dateSub}>{isToday ? 'Today' : fmt(date)}</Text>
                        {isToday && (
                          <Text testID="today-badge" style={styles.srOnly}>
                            Today
                          </Text>
                        )}
                      </>
                    )}
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={[styles.sessionTitle, s.status === 'done' && styles.doneTitle]} numberOfLines={1}>
                      {titleOf(s.workoutId)}
                    </Text>
                    <Text style={styles.sessionMeta}>
                      {[mins ? `${mins} min` : null, s.light ? 'lighter' : null, s.time ?? 'No time'].filter(Boolean).join(' · ')}
                    </Text>
                    {m.main.length > 0 && (
                      <View style={styles.chipRow} testID={`muscles-${s.id}`}>
                        {mainNames.slice(0, 2).map(name => (
                          <Text key={name} style={styles.muscleChip}>
                            {name}
                          </Text>
                        ))}
                        {extra > 0 && <Text style={styles.moreChip}>+{extra}</Text>}
                      </View>
                    )}
                  </View>
                  {s.status === 'done' ? (
                    <Text style={styles.doneMark}>✓ Done</Text>
                  ) : s.status === 'skipped' ? (
                    <Text style={styles.sessionMeta} testID={`stopped-${s.id}`}>Stopped</Text>
                  ) : canStart ? (
                    <Pressable
                      testID={`start-${s.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Start ${titleOf(s.workoutId)}`}
                      style={styles.startBtn}
                      onPress={() => onStart?.(s.id)}>
                      <Text style={styles.startText}>Start</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.chevron}>›</Text>
                  )}
                </Pressable>
              );
            })}
            {/* Days already over take no new sessions: a planned session there could never be started. */}
            {date >= todayStr && (
              <Pressable
                testID={`add-${date}`}
                accessibilityRole="button"
                accessibilityLabel={`Add a workout on ${DAYS[i]} ${fmt(date)}`}
                hitSlop={6}
                style={styles.addAnother}
                onPress={() => setAddDate(date)}>
                <Text style={styles.addAnotherText}>+ Add another workout</Text>
              </Pressable>
            )}
          </View>
        );
      })}

      {onOpenLibrary && (
        <Pressable
          testID="open-library"
          accessibilityRole="button"
          accessibilityLabel="Open workout library"
          onPress={onOpenLibrary}
          style={styles.library}>
          <View style={styles.libraryText}>
            <Text style={styles.focusTitle}>Workout library</Text>
            <Text style={styles.focusHint}>Browse routines, make your own, or train something extra.</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      )}

      <Sheet visible={menuOpen} title={label} onClose={() => setMenuOpen(false)}>
        <View style={styles.stack}>
          <Button
            label={sessions.length ? 'Rebuild this week' : 'Build my week'}
            onPress={openBuilderNow}
            testID="menu-build-week"
          />
          <Button
            kind="secondary"
            label="Copy to next week"
            onPress={() => {
              setMenuOpen(false);
              copy();
            }}
            disabled={sessions.length === 0}
            testID="menu-copy-week"
          />
        </View>
      </Sheet>

      <Sheet visible={addDate !== null} title="Add a workout" onClose={closeAdd}>
        <View style={[styles.chips, styles.tabs]}>
          <Chip testID="add-tab-saved" label="Saved workouts" selected={addTab === 'saved'} onPress={() => setAddTab('saved')} />
          <Chip testID="add-tab-exercise" label="Quick exercise" selected={addTab === 'exercise'} onPress={() => setAddTab('exercise')} />
          <Chip testID="add-tab-build" label="Build your own" selected={addTab === 'build'} onPress={() => setAddTab('build')} />
        </View>
        <View style={styles.addSheetBody}>
          {addTab === 'saved' ? (
            <View style={styles.addTabPane}>
              <TextInput
                testID="plan-saved-search"
                accessibilityLabel="Search saved workouts"
                style={styles.input}
                value={savedQuery}
                onChangeText={setSavedQuery}
                placeholder="Search saved workouts..."
                placeholderTextColor={colors.muted}
              />
              <ScrollView style={styles.flex} keyboardShouldPersistTaps="handled">
                {(() => {
                  const q = savedQuery.trim().toLowerCase();
                  const list = q
                    ? ordered.filter(
                        w =>
                          w.title.toLowerCase().includes(q) ||
                          w.items.some(it =>
                            store.exerciseName(it.exerciseId).toLowerCase().includes(q),
                          ),
                      )
                    : ordered;
                  if (list.length === 0) {
                    return <Text style={styles.sessionMeta}>No workouts match your search.</Text>;
                  }
                  return list.map(w => {
                    const warn = workoutCaution(w.items);
                    const choose = () => {
                      if (warn && addDate) {
                        const target = addDate;
                        setAddDate(null);
                        setPendingWorkout({ id: w.id, title: w.title, date: target, summary: warn.summary });
                        return;
                      }
                      add(w.id);
                    };
                    return (
                      <Pressable
                        key={w.id}
                        testID={`pick-${w.id}`}
                        accessibilityRole="button"
                        style={styles.pick}
                        onPress={choose}>
                        <Text style={styles.sessionTitle}>
                          {w.title}
                          {w.source === 'custom' ? ' (yours)' : ''}
                        </Text>
                        <Text style={styles.sessionMeta}>
                          {w.items.length} exercises · about {store.estimateMinutes(w)} min
                        </Text>
                        {warn && (
                          <Text style={styles.caution} testID={`pick-caution-${w.id}`}>
                            ⚠ {warn.summary}
                          </Text>
                        )}
                      </Pressable>
                    );
                  });
                })()}
              </ScrollView>
            </View>
          ) : addTab === 'exercise' ? (
            <View style={styles.addTabPane}>
              <ExerciseFilterBar
                items={store.listExercises().map(exerciseFilterable)}
                value={exerciseFilter}
                onChange={setExerciseFilter}
                shown={filterExercises(store.listExercises(), exerciseFilter, exerciseAvoid).length}
                canFilterSafe={exerciseAvoid.length > 0}
                searchTestID="plan-exercise-search"
              />
              <ScrollView style={styles.flex} keyboardShouldPersistTaps="handled">
                {(() => {
                  const list = filterExercises(store.listExercises(), exerciseFilter, exerciseAvoid);
                  if (list.length === 0) {
                    return <Text style={styles.sessionMeta}>No exercises match your search.</Text>;
                  }
                  return list.map(ex => {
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
                      <View key={ex.id} style={[styles.pickRow, levelEdge(ex.level), styles.edgePad]}>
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
                          <LevelBadge level={ex.level} testID={`plan-level-${ex.id}`} />
                          {warn && (
                            <Text style={styles.caution} testID={`plan-ex-caution-${ex.id}`}>
                              ⚠ {warn.summary}
                            </Text>
                          )}
                        </Pressable>
                        <ExerciseGuideButton exerciseId={ex.id} testID={`plan-ex-guide-${ex.id}`} />
                      </View>
                    );
                  });
                })()}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.addTabPane}>
              <TextInput
                testID="plan-combo-search"
                accessibilityLabel="Search exercises to combine"
                style={styles.input}
                value={comboQuery}
                onChangeText={setComboQuery}
                placeholder="Search exercises..."
                placeholderTextColor={colors.muted}
              />
              <ScrollView style={styles.flex} contentContainerStyle={styles.stack} keyboardShouldPersistTaps="handled">
                <Text style={styles.sessionMeta}>
                  Tick exercises in the order you want to do them. They are saved as your own workout.
                </Text>
                <View style={styles.chips}>
                  {store
                    .listExercises()
                    .filter(e => {
                      const q = comboQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        e.name.toLowerCase().includes(q) ||
                        e.equipment.some(eq => eq.toLowerCase().includes(q))
                      );
                    })
                    .map(e => {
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
              </ScrollView>
              {(() => {
                // Same warning as a saved workout: the areas the ticked exercises load. It informs, it does not block.
                const warn = picked.length ? workoutCaution(picked.map(exerciseId => ({ exerciseId }))) : null;
                return warn ? (
                  <Text style={styles.caution} testID="combo-caution">
                    ⚠ {warn.summary}
                  </Text>
                ) : null;
              })()}
              <Button
                testID="combo-add"
                label={picked.length ? `Add ${picked.length} ${picked.length === 1 ? 'exercise' : 'exercises'}` : 'Pick at least one exercise'}
                disabled={picked.length === 0}
                onPress={addCombo}
              />
            </View>
          )}
        </View>
      </Sheet>

      <ConfirmDialog
        visible={replaceCount !== null}
        eyebrow="COPY WEEK"
        title="Replace next week?"
        message={`Next week already has ${replaceCount ?? 0} planned ${replaceCount === 1 ? 'workout' : 'workouts'}. Copying replaces ${replaceCount === 1 ? 'it' : 'them'} with this week's plan. Finished workouts stay.`}
        cancelLabel="Keep next week"
        confirmLabel="Replace"
        tone="danger"
        cancelTestID="copy-replace-cancel"
        confirmTestID="copy-replace-confirm"
        onCancel={() => setReplaceCount(null)}
        onConfirm={runCopy}
      />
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
      <ConfirmDialog
        visible={pendingWorkout !== null}
        eyebrow="HEADS UP"
        title="Heads up for your body"
        message={pendingWorkout ? `${pendingWorkout.title} ${pendingWorkout.summary.toLowerCase()}.` : ''}
        note={SAFETY_NOTICE}
        cancelLabel="Cancel"
        confirmLabel="Add anyway"
        tone="caution"
        cancelTestID="plan-workout-caution-cancel"
        confirmTestID="plan-workout-caution-confirm"
        onCancel={() => {
          const prevDate = pendingWorkout?.date ?? null;
          setPendingWorkout(null);
          if (prevDate) {
            setAddDate(prevDate);
            setAddTab('saved');
          }
        }}
        onConfirm={() => {
          const pending = pendingWorkout;
          setPendingWorkout(null);
          if (pending) add(pending.id, pending.date);
        }}
      />
      <ConfirmDialog
        visible={confirmRemove !== null}
        eyebrow="REMOVE"
        title="Remove from your plan?"
        message={confirmRemove
          ? `${titleOf(confirmRemove.workoutId)} on ${fmt(confirmRemove.date)}${confirmRemove.time ? ` at ${confirmRemove.time}` : ''} will be taken off your plan.${confirmRemove.status === 'done' ? ' Its saved workout stays in History.' : ''}`
          : ''}
        cancelLabel="Keep it"
        confirmLabel="Remove"
        tone="danger"
        cancelTestID="remove-cancel"
        confirmTestID="remove-confirm"
        onCancel={() => setConfirmRemove(null)}
        onConfirm={() => {
          const target = confirmRemove;
          setConfirmRemove(null);
          if (!target) return;
          store.removeSession(target.id);
          setMessage('Removed from your plan.');
          bump();
        }}
      />

      <Sheet
        visible={selected !== null}
        title={selected ? titleOf(selected.workoutId) : ''}
        onClose={() => setSelected(null)}>
        <ScrollView contentContainerStyle={styles.stack}>
          {selectedMuscles && selectedMuscles.main.length > 0 && (
            <View style={styles.sessionMuscles} testID="session-muscles">
              <BodyMap levels={selectedMuscles.levels} height={210} gender={gender} />
              <View style={styles.muscleRow}>
                <Text style={styles.muscleRowText}>
                  <Text style={styles.bold}>Main · </Text>
                  {plainLabels(selectedMuscles.main).join(', ')}
                </Text>
                <Text style={styles.sessionMeta}>
                  {[...new Set(selectedMuscles.main.flatMap(id => selectedMuscles.exercisesFor[id] ?? []))].join(', ')}
                </Text>
              </View>
              {selectedMuscles.support.length > 0 && (
                <View style={styles.muscleRow}>
                  <Text style={styles.muscleRowText}>
                    <Text style={styles.bold}>Also works · </Text>
                    {plainLabels(selectedMuscles.support).filter(n => !plainLabels(selectedMuscles.main).includes(n)).join(', ')}
                  </Text>
                </View>
              )}
            </View>
          )}
          {selected && selected.status === 'done' ? (
            // A finished session is history: its day and time stay as they were.
            <Text style={styles.sessionMeta} testID="done-note">
              {sessionHasWorkout?.(selected.id) ?? true
                ? 'Done. This workout is saved in History; delete it there to undo.'
                : 'Done. Marked by hand: it counts for your weekly goal, without sets or time.'}
            </Text>
          ) : (
            <>
              <Text style={styles.group}>Day</Text>
              <View style={styles.chips}>
                {/* Days already over are not offered, except the day the session is on now. */}
                {dates.map((d, i) => (d >= todayStr || d === selected?.date) && (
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
              {overlaps.length > 0 && (
                <Text style={styles.caution} testID="edit-overlap">
                  {`⚠ Overlaps ${overlaps.map(o => `${titleOf(o.workoutId)} at ${o.time} (about ${minutesOf(o)} min)`).join(', ')}. You can still save it.`}
                </Text>
              )}
              {editError !== '' && (
                <Text style={styles.error} testID="edit-error">
                  {editError}
                </Text>
              )}
            </>
          )}
          {/* Same rule as the Start button on the day card: only today's planned sessions start.
              A workout records the day it is done, so starting another day's session would mark
              that day done while History shows today. */}
          {selected && selected.status === 'planned' && selected.date === todayStr && onStart && store.getWorkout(selected.workoutId) && (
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
          {selected && selected.status !== 'done' && (
            <Button label="Save changes" testID="save-session" onPress={saveEdits} />
          )}
          {/* Only days that have come: a future session cannot be done yet. */}
          {selected && selected.status !== 'done' && selected.date <= todayStr && (
            <Button
              kind="secondary"
              label="Mark as done"
              testID="mark-done"
              onPress={() => {
                store.markSessionDone(selected.id);
                setSelected(null);
                setMessage('Marked as done. It counts for your weekly goal; start a workout to record sets and time.');
                bump();
              }}
            />
          )}
          {selected && selected.status === 'done' && sessionHasWorkout && !sessionHasWorkout(selected.id) && (
            <Button
              kind="secondary"
              label="Mark as not done"
              testID="mark-not-done"
              onPress={() => {
                store.reopenSession(selected.id);
                setSelected(null);
                setMessage('Marked as not done.');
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
                const target = selected;
                setSelected(null);
                setConfirmRemove(target);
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
              <Text style={styles.group}>Sessions per week</Text>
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
              <Text style={styles.group}>When do you usually train?</Text>
              <View style={styles.chips}>
                {PRESETS.map(t => (
                  <Chip
                    key={t.time}
                    testID={`train-time-${t.time}`}
                    label={`${t.label} ${t.time}`}
                    selected={trainTime === t.time}
                    onPress={() => setTrainTime(t.time)}
                  />
                ))}
                <Chip
                  testID="train-time-other"
                  label={trainTime !== null && !PRESETS.some(t => t.time === trainTime) ? `${trainTime} · Change` : 'Other time…'}
                  selected={trainTime !== null && !PRESETS.some(t => t.time === trainTime)}
                  onPress={() => pickTime(trainTime, setTrainTime)}
                />
                <Chip testID="train-time-none" label="No set time" selected={trainTime === null} onPress={() => setTrainTime(null)} />
              </View>
              <Text style={styles.sessionMeta} testID="train-time-note">
                {trainTime === null
                  ? 'Without a time, FitLens can’t remind you before a session. You can add one to each session later.'
                  : 'Every session gets this time, so your reminders know when to nudge you. You can change any session later.'}
              </Text>
              <Text style={styles.group}>Equipment you have</Text>
              <View style={styles.chips}>
                {/* Nothing ticked already meant bodyweight only; say so, so nobody ticks "Mat" just to answer. */}
                <Chip
                  testID="equip-none"
                  label="No equipment"
                  selected={equipment.length === 0}
                  onPress={() => setEquipment([])}
                />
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
              <Text style={styles.group}>Areas to avoid</Text>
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
              <Button label="Preview" onPress={() => preview()} testID="preview-draft" />
            </View>
          ) : (
            <View style={styles.stack}>
              <Text style={styles.group}>Your suggested week</Text>
              {adjustText !== '' && (
                <Text style={styles.sessionMeta} testID="draft-adjust-note">
                  {adjustText}
                </Text>
              )}
              {draft !== null && plannedInWeek > 0 && (
                <Text style={styles.sessionMeta} testID="draft-replace-note">
                  Using this plan replaces the {plannedInWeek} planned {plannedInWeek === 1 ? 'workout' : 'workouts'} already in this week. Finished workouts stay.
                </Text>
              )}
              {draft && (draft.missedDays ?? 0) > 0 && (
                <View style={styles.stack}>
                  <Text style={styles.sessionMeta} testID="draft-missed-note">
                    {draft.sessions.length === 0
                      ? 'The days of this week are already over.'
                      : draft.restLimited
                      ? `To keep rest days between workouts, this week has ${draft.sessions.length} of your ${draft.adjust.daysPerWeek} sessions.`
                      : `Only ${draft.sessions.length} ${draft.sessions.length === 1 ? 'day fits' : 'days fit'} before the week ends, so this week has ${draft.sessions.length} of your ${draft.adjust.daysPerWeek} sessions.`}{' '}
                    You can plan next week instead.
                  </Text>
                  <Button kind="secondary" label="Plan next week instead" onPress={planNextWeekInstead} disabled={isApplying} testID="plan-next-week" />
                </View>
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
              {draftShort && (
                <Text style={styles.sessionMeta} testID="draft-short-note">
                  You asked for {draft?.adjust.minutes} minutes. Some sessions are shorter: that is the most we add for your
                  level, equipment and areas to avoid.
                </Text>
              )}
              {draft === null ? (
                <Text style={styles.sessionMeta} testID="draft-empty">
                  We couldn’t find a safe set of workouts for those answers. Try fewer areas to avoid, or add equipment.
                </Text>
              ) : (
                draft.sessions.map(s => (
                  <View key={s.date} style={styles.pick}>
                    <Text style={styles.sessionTitle} testID="draft-day">
                      {s.date === todayStr ? 'Today' : DAYS[dates.indexOf(s.date)]} · {fmt(s.date)}{s.time ? ` · ${s.time}` : ''}
                    </Text>
                    <Text style={styles.sessionMeta} testID="draft-row">
                      {titleOf(s.workoutId)}
                    </Text>
                    <Text style={styles.sessionMeta} testID="draft-minutes">
                      {`about ${minutesOf({ ...s, light: draftLight })} min${draftLight ? ' · lighter' : ''}`}
                    </Text>
                    {ai.status === 'ai' && ai.reasons[s.date] ? (
                      <Text style={styles.aiReason} testID="draft-ai-reason">{ai.reasons[s.date]}</Text>
                    ) : null}
                  </View>
                ))
              )}
              {applyError ? <Text accessibilityRole="alert" style={styles.error}>{applyError}</Text> : null}
              {draft != null && draft.sessions.length > 0 && <Button label="Use this plan" onPress={apply} disabled={isApplying} testID="apply-draft" />}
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
  page: { padding: 20, paddingTop: 8, paddingBottom: 40, gap: 10 },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  weekLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  weekLabel: { fontSize: 22, fontWeight: '900', color: colors.ink },
  weekRange: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: -4 },
  menuDots: { fontSize: 18, fontWeight: '900', color: colors.muted, letterSpacing: 1 },
  progress: { flexDirection: 'row', gap: 5 },
  progressSeg: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#DCE2D4' },
  progressOn: { backgroundColor: '#739067' },
  hero: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 16, gap: 8 },
  heroTitle: { fontSize: 17, fontWeight: '900', color: colors.ink },
  heroText: { fontSize: 13, fontWeight: '600', color: colors.muted, lineHeight: 18 },
  heroLink: { alignItems: 'center', paddingVertical: 6 },
  library: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 14, marginTop: 4 },
  libraryText: { flex: 1, gap: 2 },
  link: { fontSize: 13, fontWeight: '800', color: colors.accent },
  focus: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 14, gap: 6 },
  focusTitle: { fontSize: 15, fontWeight: '900', color: colors.ink },
  focusHint: { fontSize: 12, fontWeight: '600', color: colors.muted },
  untouched: { fontSize: 12, fontWeight: '700', color: '#3F6378', backgroundColor: '#E3EDF3', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
  restRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: colors.line },
  restDay: { width: 64, fontSize: 13, fontWeight: '800', color: colors.muted },
  restToday: { color: colors.accent },
  restText: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.faint },
  srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  dayGroup: { gap: 6 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 12 },
  cardToday: { borderColor: colors.accent, borderWidth: 2, backgroundColor: '#EEF3EA' },
  dateCol: { width: 44, alignSelf: 'stretch' },
  dateDay: { fontSize: 15, fontWeight: '900', color: colors.ink },
  dateSub: { fontSize: 11, fontWeight: '600', color: colors.muted },
  addAnother: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#b5c7ba',
    backgroundColor: '#f7f8f2',
  },
  addAnotherText: { fontSize: 12, fontWeight: '800', color: colors.accent },
  cardBody: { flex: 1, minWidth: 0, gap: 2 },
  doneTitle: { color: colors.muted },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  muscleChip: { fontSize: 11, fontWeight: '800', color: '#A8321F', backgroundColor: '#FFE3DC', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  moreChip: { fontSize: 11, fontWeight: '800', color: colors.muted, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  doneMark: { fontSize: 12, fontWeight: '900', color: colors.accent },
  startBtn: { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  startText: { fontSize: 13, fontWeight: '900', color: colors.white },
  chevron: { fontSize: 20, color: colors.faint },
  sessionMuscles: { gap: 8, marginBottom: 6 },
  muscleRow: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 10, gap: 2 },
  muscleRowText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  bold: { fontWeight: '900' },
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
  addSheetBody: { height: 420 },
  addTabPane: { flex: 1, gap: 10 },
  status: { alignSelf: 'flex-start', fontSize: 13, fontWeight: '800', color: colors.accent, backgroundColor: colors.accentSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' },
  day: { backgroundColor: colors.card, borderWidth: 1, borderColor: '#e0e6d6', borderRadius: 20, padding: 12, gap: 6 },
  dayToday: { borderColor: colors.accent, borderWidth: 2, backgroundColor: '#f3f7ee' },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayTitle: { fontSize: 15, fontWeight: '900', color: colors.ink },
  dayDate: { fontSize: 12, fontWeight: '700', color: colors.muted },
  todayPill: { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  todayPillText: { fontSize: 11, fontWeight: '800', color: colors.white },
  add: {
    width: 28,
    height: 28,
    borderRadius: 14,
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
  edgePad: { paddingLeft: 10 },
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
