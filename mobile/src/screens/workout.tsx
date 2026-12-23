import { useEffect, useRef, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { goBackOrHome, useAppNavigation, useAppRoute } from '../navigation';
import { getLastSets } from '../modules/history/history';
import { formatDuration } from '../modules/history/history-summary';
import {
  advanceClock,
  actOnSession,
  applyLastSets,
  enteredUnfinishedSets,
  extendRest,
  lastSetEdits,
  setElapsedMs,
  skipTimeAway,
  type ActiveTraining,
} from '../modules/training/session-model';
import {
  beginWorkout,
  completeWorkout,
  discardDamagedTraining,
  discardTraining,
  getActiveTraining,
  saveActiveTraining,
} from '../modules/training/training-service';
import { getProfile } from '../modules/profile/profile';
import { isDurationTarget, type TrainingAction } from '../modules/training/training-model';
import { getExercise } from '../modules/workouts/exercises';
import { getStore } from '../modules/workouts/store';
import { getSession, getWeekSchedule } from '../modules/workouts/schedule';
import { dayLabel, toDateKey, weekStartOf } from '../shared/dates';
import { SAFETY_NOTICE } from '../shared/safety';
import { storageReady } from '../shared/storage';
import { Button, Divider, Screen, TopBar } from '../ui/components';
import { ConfirmDialog } from '../ui/parts';
import SafetyNotice from '../ui/safety-notice';
import { colors, space, type } from '../ui/theme';
import TrainingSetRow, { SetTableHeader } from './training-set-row';
import { exerciseCaution } from './WorkoutsScreen';
import ExerciseGuideButton from '../ui/exercise-guide';
import { resolveMapping } from '../modules/insights/training-focus-model';
import { plainLabels } from '../modules/workouts/plan-muscles';
import {
  applyCameraReps,
  cameraTargetFor,
  cameraTargetReps,
  type CameraTarget,
} from '../modules/training/camera-handoff';
import { supportsCameraExercise } from '../modules/camera/camera-session';

/** Small rounded button for the top bar and footer. `title` is also its accessible name. */
function Pill({ title, glyph, tone, disabled, onPress }: {
  title: string;
  glyph?: string;
  tone?: 'danger';
  disabled?: boolean;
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
      style={[styles.pill, tone === 'danger' && styles.pillDanger, glyph === '✕' && styles.pillIcon, disabled && styles.pillOff]}>
      {glyph ? <Text style={glyph === '✕' ? styles.pillGlyph : styles.pillText}>{glyph}</Text> : null}
      {glyph === '✕' ? null : <Text style={[styles.pillText, tone === 'danger' && styles.pillTextDanger]}>{title}</Text>}
    </Pressable>
  );
}

/** The same body warning Plan shows before adding a workout: areas to avoid that its exercises load. */
const workoutCaution = (items: readonly { exerciseId: string }[]) =>
  exerciseCaution(
    { regions: [...new Set(items.flatMap(item => getExercise(item.exerciseId)?.regions ?? []))] },
    { profile: getProfile().avoidRegions },
  );

type StartInput = { workout?: string; session?: string; exercise?: string };

/** "4:05", or "1:04:05" once past an hour. */
const time = (ms: number) => {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

/** Coming back to a running workout after this long asks whether the time away was training. */
const AWAY_PROMPT_MS = 30 * 60 * 1000;
const clockRunning = (s: ActiveTraining) => !s.finishedAt && s.training.phase !== 'paused';

export default function WorkoutScreen() {
  const nav = useAppNavigation();
  const params = useAppRoute<'Workout'>().params;
  const selectedId = params?.session ?? params?.workout ?? params?.exercise;
  const selectionKey = selectedId
    ? `${params?.session ? 'session' : params?.workout ? 'workout' : 'exercise'}:${selectedId}`
    : null;
  const [initial, setInitial] = useState(() => {
    try {
      return { session: getActiveTraining(), error: '' };
    } catch (e) {
      return {
        session: null,
        error: e instanceof Error ? e.message : 'Saved workout needs recovery.',
      };
    }
  });
  const [session, setSession] = useState<ActiveTraining | null>(
    initial.session,
  );
  const current = useRef(session);
  const [error, setError] = useState(initial.error);
  const [pending, setPending] = useState(0);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [ack, setAck] = useState(initial.session?.revision ?? 0);
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState('');
  const [infoDialog, setInfoDialog] = useState<{
    eyebrow: string;
    title: string;
    message: string;
    buttonLabel: string;
    leaveOnClose?: boolean;
    /** Saved workout to open in Check-in once the dialog is closed. */
    checkInOnClose?: string;
  } | null>(null);
  const [acceptedSelection, setAcceptedSelection] = useState<{ activeId: string; key: string } | null>(null);
  // A forgotten workout keeps counting (background time counts on purpose), so after a long gap ask
  // whether that time was training. On open the gap is measured from the last action.
  const [away, setAway] = useState<{ sessionId: string; fromMs: number } | null>(() => {
    const s = initial.session;
    return s && clockRunning(s) && Date.now() - s.clockMs >= AWAY_PROMPT_MS
      ? { sessionId: s.id, fromMs: s.clockMs }
      : null;
  });
  const leftAt = useRef<number | null>(null);
  const dirty = session !== null && ack < session.revision;
  usePreventRemove(dirty || pending > 0 || busy, () => {
    setInfoDialog({
      eyebrow: 'SAVING',
      title: 'Workout not saved yet',
      message: 'Wait for saving to finish, or retry the save before leaving.',
      buttonLabel: 'Got it',
    });
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const listener = AppState.addEventListener('change', next => {
      const at = Date.now();
      setNow(at);
      if (next !== 'active') {
        leftAt.current ??= at;
        return;
      }
      const from = leftAt.current;
      leftAt.current = null;
      const live = current.current;
      if (from === null || !live || !clockRunning(live) || at - from < AWAY_PROMPT_MS) return;
      // Keep the earlier start if the question is still open from a previous return.
      setAway(open => (open?.sessionId === live.id ? open : { sessionId: live.id, fromMs: from }));
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);

  const publish = (next: ActiveTraining | null) => {
    current.current = next;
    setSession(next);
    setNow(Date.now());
  };
  const message = (e: unknown) =>
    setError(e instanceof Error ? e.message : 'Could not save. Please retry.');
  const persist = async (next: ActiveTraining) => {
    setPending(n => n + 1);
    try {
      await saveActiveTraining(next);
      setAck(n => Math.max(n, next.revision));
      if (current.current?.revision === next.revision) setError('');
    } catch (e) {
      message(e);
    } finally {
      setPending(n => n - 1);
    }
  };
  const change = (update: (s: ActiveTraining) => ActiveTraining) => {
    if (!current.current || busyRef.current) return;
    try {
      const next = update(current.current);
      publish(next);
      persist(next);
    } catch (e) {
      message(e);
    }
  };
  const act = (action: TrainingAction) =>
    change(s => actOnSession(s, action, Date.now()));
  const acceptSelection = (activeId: string) => {
    if (selectionKey) setAcceptedSelection({ activeId, key: selectionKey });
  };
  const begin = async (
    input: StartInput,
    replace?: ActiveTraining,
  ) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const next = await beginWorkout(input, undefined, Date.now(), replace);
      acceptSelection(next.id);
      publish(next);
      setAck(next.revision);
    } catch (e) {
      message(e);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  /** Starts what the user chose. A planned session may have been planned before an area started to
   * hurt, so it is checked against today's areas to avoid: ask once, never block. */
  const startChosen = (input: StartInput) => {
    const planned = input.session ? getSession(input.session) : null;
    const workout = planned && getStore().getWorkout(planned.workoutId);
    const warn = workout ? workoutCaution(workout.items) : null;
    if (workout && warn)
      setCautionStart({ input, message: `${workout.title} ${warn.summary.toLowerCase()}.` });
    else begin(input);
  };
  // Opening Workout with a chosen workout or session starts it straight away. Runs once per
  // selection; an existing workout still goes through the resume/discard choice below.
  const handledSelection = useRef<string | null>(null);
  useEffect(() => {
    if (!selectionKey || handledSelection.current === selectionKey) return;
    handledSelection.current = selectionKey;
    if (current.current || initial.error || !storageReady() || !params) return;
    startChosen(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey]);
  const finish = async (pain = false) => {
    if (!current.current || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const next = current.current.finishedAt
        ? current.current
        : actOnSession(
          current.current,
          { type: pain ? 'stopByPain' : 'finish' },
          Date.now(),
        );
      publish(next); // Pain stops immediately, even when the device save later fails.
      const result = await completeWorkout(next);
      publish(null);
      setAck(0);
      busyRef.current = false;
      setBusy(false);
      // Navigate after this render releases the unsaved-changes guard. When the planned session is
      // gone, say so first: leaving at once would unmount this screen and the message with it.
      if (result.history && result.missingSession)
        setInfoDialog({
          eyebrow: 'WORKOUT SAVED',
          title: 'Workout saved',
          message: 'The calendar session no longer exists. Your result is safe.',
          buttonLabel: 'Continue',
          checkInOnClose: result.history.id,
        });
      else if (result.history) setCompletedHistory(result.history.id);
      else
        setInfoDialog({
          eyebrow: 'WORKOUT ENDED',
          title: 'Workout ended',
          message: 'No completed sets were recorded. Your schedule was not marked done.',
          buttonLabel: 'Done',
          leaveOnClose: true,
        });
    } catch (e) {
      message(e);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const [completedHistory, setCompletedHistory] = useState<string | null>(null);
  const closeInfoDialog = () => {
    const closed = infoDialog;
    setInfoDialog(null);
    if (closed?.checkInOnClose) setCompletedHistory(closed.checkInOnClose);
    else if (closed?.leaveOnClose) goBackOrHome(nav);
  };
  useEffect(() => {
    if (completedHistory && !busy && pending === 0 && !session) {
      nav.replace('CheckIn', { history: completedHistory, fromWorkout: true });
    }
  }, [completedHistory, busy, pending, session, nav]);

  // Camera hand-off (#32): remember which set opened Camera, then fill that set's
  // reps when Camera returns `cameraReps` (routes.ts). Manual entry is unchanged.
  const cameraTarget = useRef<CameraTarget | null>(null);
  const latestChange = useRef(change);
  latestChange.current = change;
  const openCamera = (setIndex: number) => {
    const live = current.current;
    const target = live && !busyRef.current ? cameraTargetFor(live, setIndex) : null;
    if (!live || !target) return;
    cameraTarget.current = target;
    const planned = live.training.exercises[target.exerciseIndex];
    const targetReps = cameraTargetReps(planned.targetReps);
    nav.navigate('Camera', {
      exerciseId: planned.exerciseId,
      ...(targetReps ? { targetReps } : {}),
    });
  };
  const cameraReps = params?.cameraReps;
  useEffect(() => {
    if (cameraReps === undefined) return;
    // Clear it so the same count returned again later is still a change.
    nav.setParams({ cameraReps: undefined });
    const target = cameraTarget.current;
    cameraTarget.current = null;
    if (!current.current) {
      setError('There is no active workout for this camera count.');
      return;
    }
    latestChange.current(s => applyCameraReps(s, target, cameraReps, Date.now()));
  }, [cameraReps, nav]);

  const [discarded, setDiscarded] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  // Chosen, but it loads an area the user avoids: ask once, never block.
  const [cautionStart, setCautionStart] = useState<{ input: StartInput; message: string } | null>(null);
  useEffect(() => {
    if (discarded && !busy && pending === 0 && !session) {
      goBackOrHome(nav);
    }
  }, [discarded, busy, pending, session, nav]);

  // Typed-but-not-completed sets are not saved; ask before moving on or finishing.
  // A pain stop never asks: it must stop at once.
  const [unfinished, setUnfinished] = useState<{ next: boolean; count: number } | null>(null);
  // Keep the last question on screen while the dialog fades out, so it never reads "0 sets".
  const lastUnfinished = useRef({ next: false, count: 1 });
  if (unfinished) lastUnfinished.current = unfinished;
  const shownUnfinished = unfinished ?? lastUnfinished.current;
  const doneExercise = () => {
    const count = current.current ? enteredUnfinishedSets(current.current, 'current') : 0;
    if (count) setUnfinished({ next: true, count });
    else act({ type: 'nextExercise' });
  };
  const finishWorkout = () => {
    const live = current.current;
    const count = live && !live.finishedAt ? enteredUnfinishedSets(live, 'all') : 0;
    if (count) setUnfinished({ next: false, count });
    else finish();
  };
  const confirmUnfinished = () => {
    const choice = unfinished;
    setUnfinished(null);
    if (choice?.next) act({ type: 'nextExercise' });
    else if (choice) finish();
  };

  const discard = () => setConfirmDiscardOpen(true);
  const confirmDiscard = async () => {
    setConfirmDiscardOpen(false);
    if (busyRef.current || pending) return;
    const live = current.current;
    if (!live && !initial.error) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (!live) {
        await discardDamagedTraining();
        setInitial({ session: null, error: '' });
        setError('');
        return;
      }
      await discardTraining(live.id);
      publish(null);
      setAck(0);
      setError('');
      setDiscarded(true);
    } catch (e) {
      message(e);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const view = session ? advanceClock(session, now) : null;
  const exercise = view?.training.exercises[view.training.exerciseIndex];
  const timed = isDurationTarget(exercise?.targetReps);
  const cameraCounts = !!exercise && !timed && supportsCameraExercise(exercise.exerciseId);
  const exerciseIndex = view?.training.exerciseIndex;
  useEffect(() => setNotice(''), [exerciseIndex]);
  const lastSets = exercise ? getLastSets(exercise.exerciseId) : [];
  const canUseLastSets =
    exercise !== undefined && lastSetEdits(exercise, lastSets).length > 0;
  const terminal = !!session?.finishedAt;
  const exerciseInfo = exercise ? getExercise(exercise.exerciseId) : undefined;
  const muscles = exercise ? resolveMapping(exercise.exerciseId) : null;
  const currentSet = exercise ? exercise.sets.findIndex(s => !s.done) : -1;
  const phase = view?.training.phase;
  const resting = phase === 'rest' || (phase === 'paused' && view?.training.pausedFrom === 'rest');
  const nextExercise = view && view.training.exerciseIndex + 1 < view.training.exercises.length
    ? view.training.exercises[view.training.exerciseIndex + 1]
    : undefined;
  const locked = busy || terminal || session?.training.phase === 'paused';
  const isLastExercise =
    view !== null &&
    view.training.exerciseIndex === view.training.exercises.length - 1;
  const matchesSelection = params?.session
    ? session?.sessionId === params.session
    : params?.exercise
      ? session?.sessionId === null && session.workoutId === `quick:${params.exercise}`
      // Also when it counts for today's plan: beginWorkout links it to the planned session.
      : session?.workoutId === params?.workout;
  const showConflict = !!session && !!selectionKey && !matchesSelection &&
    !(acceptedSelection?.activeId === session.id && acceptedSelection.key === selectionKey);
  const selectedWorkoutId = showConflict
    ? params?.session ? getSession(params.session)?.workoutId : params?.workout
    : undefined;
  const selectedTitle = showConflict
    ? params?.exercise
      ? getExercise(params.exercise)?.name
      : selectedWorkoutId
        ? getStore().getWorkout(selectedWorkoutId)?.title
        : undefined
    : undefined;
  const schedules = getWeekSchedule(weekStartOf(toDateKey(new Date()))).filter(
    s => s.status === 'planned',
  );
  const awayOpen =
    !!away && !!session && session.id === away.sessionId && clockRunning(session) && !showConflict;
  // Keep the last duration on screen while the dialog fades out.
  const lastAwayMs = useRef(0);
  if (awayOpen && away) lastAwayMs.current = Math.max(0, now - away.fromMs);
  const skipAway = () => {
    const from = away?.fromMs;
    setAway(null);
    if (from !== undefined) change(s => skipTimeAway(s, from, Date.now()));
  };
  const doneSets = view ? view.training.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0) : 0;
  const saveState = session
    ? pending || busy
      ? 'Saving…'
      : dirty
        ? 'Not saved yet'
        : 'Saved on device'
    : '';
  // Timers, the pain stop and the one main action live in the fixed footer, so they stay in reach
  // while the set table scrolls. The pain stop is one tap: it must stop at once (never asks).
  const timerFooter =
    session && view && exercise && !showConflict ? (
      <View style={styles.footer}>
        {!terminal ? (
          <View style={styles.timerBar} accessibilityLiveRegion="none">
            <View style={styles.timerCell}>
              <Text style={styles.timerLabel}>This exercise</Text>
              <Text style={styles.timerValue} accessibilityLabel={`This exercise ${time(setElapsedMs(view))}`}>
                {time(setElapsedMs(view))}
              </Text>
            </View>
            <View style={styles.timerCell}>
              <Text style={styles.timerLabel}>Total</Text>
              <Text style={styles.timerValue} accessibilityLabel={`Total ${time(view.elapsedMs)}`}>
                {time(view.elapsedMs)}
              </Text>
            </View>
            <Pill title="I feel pain" tone="danger" disabled={busy} onPress={() => finish(true)} />
          </View>
        ) : null}
        {terminal ? (
          <Button
            title="Retry saving result"
            disabled={busy || pending > 0}
            onPress={() => {
              finish();
            }}
          />
        ) : isLastExercise ? (
          <Button title="Done workout" disabled={busy || pending > 0} onPress={finishWorkout} />
        ) : (
          <Button title="Done exercise" trailing="→" disabled={locked} onPress={doneExercise} />
        )}
        {dirty && !terminal ? (
          <Button
            title="Retry saving workout"
            variant="text"
            disabled={pending > 0 || busy}
            onPress={() => {
              if (current.current) persist(current.current);
            }}
          />
        ) : (
          <Text style={styles.saveState}>{saveState}</Text>
        )}
      </View>
    ) : undefined;
  return (
    <Screen footer={timerFooter}>
      {session && view && exercise && !showConflict ? null : <TopBar title="Workout" />}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {!storageReady() ? (
        <Text style={styles.error}>
          Saved data could not be loaded. Reopen the app to retry before
          starting a workout.
        </Text>
      ) : null}
      {session && params && showConflict ? (
        <View style={styles.stack}>
          <Text style={type.title}>A workout is in progress</Text>
          <Text style={type.body}>
            {terminal ? `${session.title} still needs to be saved.` : `${session.title} is still active.`}{' '}
            {selectedTitle ? `You selected ${selectedTitle}.` : 'You selected a different workout.'}
          </Text>
          <Button
            title={terminal ? 'Return to save current workout' : 'Resume current workout'}
            disabled={busy}
            onPress={() => acceptSelection(session.id)}
          />
          {!terminal ? (
            <>
              <Text style={type.caption}>Starting the selected workout discards the current workout and its sets.</Text>
              <Button
                title="Discard and start selected workout"
                variant="danger"
                disabled={busy || !storageReady() || !selectedTitle}
                onPress={() => { begin(params, session); }}
              />
            </>
          ) : null}
        </View>
      ) : session && view && exercise ? (
        <View style={styles.stack}>
          <View style={styles.topRow}>
            {!terminal ? (
              <Pill title="End workout" glyph="✕" disabled={busy} onPress={() => setEndDialogOpen(true)} />
            ) : (
              <View style={styles.topSide} />
            )}
            <View style={styles.topMid}>
              <Text style={styles.topTitle} numberOfLines={1}>
                {session.title}
              </Text>
              <Text style={styles.topSub}>
                {`${view.training.exerciseIndex + 1} of ${view.training.exercises.length} · ${doneSets} ${doneSets === 1 ? 'set' : 'sets'} done`}
              </Text>
            </View>
            {!terminal ? (
              <Pill
                title={session.training.phase === 'paused' ? 'Resume' : 'Pause'}
                glyph={session.training.phase === 'paused' ? '▶' : '❚❚'}
                disabled={busy}
                onPress={() => act({ type: session.training.phase === 'paused' ? 'resume' : 'pause' })}
              />
            ) : (
              <View style={styles.topSide} />
            )}
          </View>
          <View style={styles.steps}>
            {view.training.exercises.map((e, i) => (
              <View
                key={i}
                style={[
                  styles.step,
                  i < view.training.exerciseIndex && styles.stepDone,
                  i === view.training.exerciseIndex && styles.stepCurrent,
                ]}
              />
            ))}
          </View>
          {session.training.phase === 'paused' ? (
            <Text style={styles.pausedBanner}>Paused. Timers are frozen until you resume.</Text>
          ) : null}
          {!terminal && !exercise.sets.some(set => set.done) && view.training.exerciseIndex === 0 ? (
            <SafetyNotice />
          ) : null}

          <View style={styles.card}>
            <Text style={styles.eyebrow}>
              {`EXERCISE ${view.training.exerciseIndex + 1} OF ${view.training.exercises.length}`}
            </Text>
            <View style={styles.nameRow}>
              <Text style={styles.exName}>
                {exerciseInfo?.name ?? exercise.exerciseId}
                <Text style={styles.exDot}>.</Text>
              </Text>
              <ExerciseGuideButton exerciseId={exercise.exerciseId} testID="exercise-guide" />
            </View>
            <Text style={styles.exMeta}>
              {[
                exerciseInfo?.equipment.length ? exerciseInfo.equipment.join(', ') : 'No equipment',
                exercise.targetReps
                  ? timed
                    ? `${exercise.sets.length} ${exercise.sets.length === 1 ? 'round' : 'rounds'} of ${exercise.targetReps}`
                    : `${exercise.sets.length} ${exercise.sets.length === 1 ? 'set' : 'sets'} of ${exercise.targetReps} reps`
                  : `${exercise.sets.length} ${exercise.sets.length === 1 ? 'set' : 'sets'}`,
                exercise.restSec ? `${exercise.restSec} s rest between sets` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {muscles && muscles.main.length > 0 ? (
              <View style={styles.chips}>
                {plainLabels(muscles.main).slice(0, 3).map(name => (
                  <Text key={name} style={styles.chipMain}>{name}</Text>
                ))}
                {plainLabels(muscles.support)
                  .filter(name => !plainLabels(muscles.main).includes(name))
                  .slice(0, 3)
                  .map(name => (
                    <Text key={name} style={styles.chipSupport}>{name}</Text>
                  ))}
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <SetTableHeader timed={timed} />
            {exercise.sets.map((set, index) => (
              <TrainingSetRow
                key={`${view.training.exerciseIndex}-${index}`}
                set={set}
                index={index}
                locked={locked}
                timed={timed}
                current={index === currentSet}
                last={lastSets[index]}
                onEdit={values =>
                  act({ type: 'editSet', setIndex: index, ...values })
                }
                onUndo={() => act({ type: 'undoSet', setIndex: index })}
                onCamera={cameraCounts ? () => openCamera(index) : undefined}
                onComplete={values =>
                  change(s =>
                    actOnSession(
                      actOnSession(
                        s,
                        { type: 'editSet', setIndex: index, ...values },
                        Date.now(),
                      ),
                      { type: 'completeSet', setIndex: index },
                      Date.now(),
                    ),
                  )
                }
              />
            ))}
            <View style={styles.links}>
              <Button title="Add set" trailing="+" variant="text" style={styles.addSet} disabled={locked} onPress={() => act({ type: 'addSet' })} />
              <Button
                title={canUseLastSets ? 'Use last time' : 'No sets to reuse'}
                variant="text"
                disabled={locked || !canUseLastSets}
                onPress={() => {
                  const filled = lastSetEdits(exercise, lastSets).length;
                  change(s => applyLastSets(s, lastSets, Date.now()));
                  setNotice(`Filled ${filled} unfinished set${filled === 1 ? '' : 's'} from last time.`);
                }}
              />
            </View>
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          </View>

          {resting ? (
            <View style={styles.rest} testID="rest-panel">
              <View style={styles.restRow}>
                <View style={styles.restText}>
                  <Text style={styles.restEyebrow}>{view.restMs > 0 ? 'TAKE A BREATHER' : 'REST DONE'}</Text>
                  <Text style={styles.restTitle}>
                    {currentSet >= 0 ? `Rest before set ${currentSet + 1}` : 'Rest'}
                  </Text>
                </View>
                <Text style={styles.restClock} accessibilityLabel={`Rest ${time(view.restMs)} left`}>
                  {time(view.restMs)}
                </Text>
              </View>
              <View style={styles.restActions}>
                <Button
                  title="+15 s"
                  variant="text"
                  disabled={locked}
                  onPress={() => change(s => extendRest(s, 15, Date.now()))}
                />
                <Button title="Skip rest" variant="text" disabled={locked} onPress={() => act({ type: 'skipRest' })} />
              </View>
            </View>
          ) : null}

          {nextExercise ? (
            <View style={styles.next}>
              <Text style={styles.nextLabel}>Up next</Text>
              <Text style={styles.nextName} numberOfLines={1}>
                {getExercise(nextExercise.exerciseId)?.name ?? nextExercise.exerciseId}
              </Text>
              <Text style={styles.nextLabel}>
                · {nextExercise.sets.length} × {nextExercise.targetReps ?? 'sets'}
              </Text>
            </View>
          ) : null}

          {session.training.phase === 'stopped' ? (
            <View style={styles.stack}>
              <Text style={type.body}>
                Your workout has stopped. Do not continue through pain.
              </Text>
              <SafetyNotice />
            </View>
          ) : null}
        </View>
      ) : discarded || infoDialog?.leaveOnClose ? null : (
        <View style={styles.stack}>
          <Text style={type.title}>Start a workout</Text>
          <SafetyNotice />
          {initial.error && storageReady() ? (
            <>
              <Text style={type.body}>
                Your last unfinished workout can’t be opened. Remove it to start a new one. Your finished workouts are safe.
              </Text>
              <Button title="Remove unfinished workout" variant="danger" disabled={busy} onPress={discard} />
            </>
          ) : null}
          {params?.workout || params?.session ? (
            <Button
              title="Start selected workout"
              disabled={busy || !!initial.error || !storageReady()}
              onPress={() => startChosen(params)}
            />
          ) : null}
          {getStore().listWorkouts().map(workout => {
            const warn = workoutCaution(workout.items);
            return (
              <View key={workout.id} style={styles.startRow}>
                <Button
                  title={workout.title}
                  variant="secondary"
                  disabled={busy || !!initial.error || !storageReady()}
                  onPress={() => {
                    if (warn) {
                      setCautionStart({
                        input: { workout: workout.id },
                        message: `${workout.title} ${warn.summary.toLowerCase()}.`,
                      });
                      return;
                    }
                    begin({ workout: workout.id });
                  }}
                />
                {warn ? (
                  <Text style={styles.caution} testID={`start-caution-${workout.id}`}>
                    ⚠ {warn.summary}
                  </Text>
                ) : null}
              </View>
            );
          })}
          <Divider />
          <Text style={type.h2}>This week’s planned sessions</Text>
          {schedules.length ? (
            schedules.map(s => (
              <Button
                key={s.id}
                title={`${getStore().getWorkout(s.workoutId)?.title ?? 'Workout'} · ${dayLabel(s.date)} · ${s.time ?? 'Any time'}`}
                variant="secondary"
                disabled={busy || !!initial.error || !storageReady()}
                onPress={() => startChosen({ session: s.id })}
              />
            ))
          ) : (
            <Text style={type.caption}>No planned sessions this week.</Text>
          )}
          <Divider />
          <Button title="Workout history" variant="text" onPress={() => nav.navigate('History')} />
        </View>
      )}
      {endDialogOpen ? (
        <Modal
          visible={endDialogOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setEndDialogOpen(false)}
        >
          <View style={styles.dialogBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              style={StyleSheet.absoluteFill}
              onPress={() => setEndDialogOpen(false)}
            />
            <View style={styles.dialogCard}>
              <View style={styles.dialogPill}>
                <Text style={styles.dialogPillText}>END WORKOUT</Text>
              </View>
              <Text style={styles.dialogTitle} accessibilityRole="header">
                Ready to finish up?
              </Text>
              <Text style={styles.dialogMessage}>
                We’ll save the sets you’ve completed so far.
              </Text>
              <View style={styles.dialogActions}>
                <Button
                  title="End & save"
                  disabled={busy || pending > 0}
                  onPress={() => {
                    setEndDialogOpen(false);
                    finishWorkout();
                  }}
                />
                <Button
                  title="Stop — I feel pain"
                  variant="danger"
                  disabled={busy}
                  onPress={() => {
                    setEndDialogOpen(false);
                    finish(true);
                  }}
                />
                <Button
                  title="Keep going"
                  variant="secondary"
                  onPress={() => setEndDialogOpen(false)}
                />
                <Button
                  title="Discard workout"
                  variant="text"
                  disabled={busy || pending > 0}
                  onPress={() => {
                    setEndDialogOpen(false);
                    discard();
                  }}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
      <ConfirmDialog
        visible={unfinished !== null}
        eyebrow="UNFINISHED SETS"
        title={`${shownUnfinished.count} ${shownUnfinished.count === 1 ? 'set is' : 'sets are'} not completed`}
        message={`You entered numbers but did not tap ✓ to complete ${shownUnfinished.count === 1 ? 'the set, so it' : 'the sets, so they'} will not be saved.`}
        cancelLabel="Go back"
        confirmLabel={shownUnfinished.next ? 'Skip and continue' : 'Finish without them'}
        cancelTestID="unfinished-cancel"
        confirmTestID="unfinished-confirm"
        onCancel={() => setUnfinished(null)}
        onConfirm={confirmUnfinished}
      />
      <ConfirmDialog
        visible={awayOpen}
        eyebrow="WELCOME BACK"
        title="Still working out?"
        message={`The workout timer kept running for ${formatDuration(lastAwayMs.current / 1000)} while you were away.`}
        note="Don’t count it removes that time from Total and This exercise. Your sets stay as they are."
        cancelLabel="Count it"
        confirmLabel="Don’t count it"
        cancelTestID="away-count"
        confirmTestID="away-skip"
        onCancel={() => setAway(null)}
        onConfirm={skipAway}
      />
      <ConfirmDialog
        visible={cautionStart !== null}
        eyebrow="HEADS UP"
        title="Heads up for your body"
        message={cautionStart?.message ?? ''}
        note={SAFETY_NOTICE}
        cancelLabel="Cancel"
        confirmLabel="Start anyway"
        tone="caution"
        cancelTestID="start-caution-cancel"
        confirmTestID="start-caution-confirm"
        onCancel={() => setCautionStart(null)}
        onConfirm={() => {
          const picked = cautionStart;
          setCautionStart(null);
          if (picked) begin(picked.input);
        }}
      />
      <ConfirmDialog
        visible={confirmDiscardOpen}
        eyebrow="DISCARD WORKOUT"
        title="Discard this workout?"
        message="Its sets will not be added to your workout history."
        cancelLabel="Keep workout"
        confirmLabel="Discard"
        tone="danger"
        cancelTestID="discard-cancel"
        confirmTestID="discard-confirm"
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={confirmDiscard}
      />
      {infoDialog ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={closeInfoDialog}
        >
          <View style={styles.dialogBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              style={StyleSheet.absoluteFill}
              onPress={closeInfoDialog}
            />
            <View style={styles.dialogCard}>
              <View style={styles.dialogPill}>
                <Text style={styles.dialogPillText}>{infoDialog.eyebrow}</Text>
              </View>
              <Text style={styles.dialogTitle} accessibilityRole="header">
                {infoDialog.title}
              </Text>
              <Text style={styles.dialogMessage}>{infoDialog.message}</Text>
              <View style={styles.dialogActions}>
                <Button
                  title={infoDialog.buttonLabel}
                  onPress={closeInfoDialog}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </Screen>
  );
}
const styles = StyleSheet.create({
  startRow: { gap: 4 },
  addSet: { gap: 6 },
  caution: { ...type.caption, color: colors.danger, paddingHorizontal: space.sm },
  stack: { gap: space.md },
  footer: { gap: 8 },
  timerBar: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  timerCell: { flex: 1 },
  timerLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  timerValue: { fontSize: 24, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  saveState: { fontSize: 11, color: colors.faint, textAlign: 'center' },
  error: { color: colors.danger, marginVertical: space.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topSide: { width: 44 },
  topMid: { flex: 1, alignItems: 'center', minWidth: 0 },
  topTitle: { fontSize: 16, fontWeight: '900', color: colors.ink },
  topSub: { fontSize: 12, fontWeight: '600', color: colors.muted },
  steps: { flexDirection: 'row', gap: 4 },
  step: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#DCE2D4' },
  stepDone: { backgroundColor: '#739067' },
  stepCurrent: { backgroundColor: colors.accent },
  pausedBanner: { fontSize: 13, fontWeight: '800', color: colors.accent, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 10, overflow: 'hidden' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 14, gap: 6 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.4, color: colors.muted },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  exName: { flex: 1, fontSize: 28, lineHeight: 32, fontWeight: '900', color: colors.ink },
  exDot: { color: colors.blush },
  exMeta: { fontSize: 13, fontWeight: '600', color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 2 },
  chipMain: { fontSize: 11, fontWeight: '800', color: '#A8321F', backgroundColor: '#FFE3DC', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  chipSupport: { fontSize: 11, fontWeight: '800', color: colors.muted, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  notice: { fontSize: 12, fontWeight: '700', color: colors.accent, paddingHorizontal: 6 },
  rest: { backgroundColor: '#DCE9F2', borderRadius: 18, padding: 14, gap: 4 },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  restText: { flex: 1 },
  restEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: '#4E6B80' },
  restTitle: { fontSize: 15, fontWeight: '900', color: colors.ink },
  restClock: { fontSize: 34, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  restActions: { flexDirection: 'row', justifyContent: 'space-between' },
  next: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CFDCC8', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 },
  nextLabel: { fontSize: 13, color: colors.muted },
  nextName: { flexShrink: 1, fontSize: 14, fontWeight: '800', color: colors.ink },
  pill: { minHeight: 36, minWidth: 44, borderRadius: 999, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft, flexDirection: 'row', gap: 6 },
  pillDanger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#E7B4A6' },
  pillIcon: { backgroundColor: 'transparent', paddingHorizontal: 6 },
  pillText: { fontSize: 13, fontWeight: '900', color: colors.accent },
  pillTextDanger: { color: colors.danger },
  pillGlyph: { fontSize: 18, color: colors.muted },
  pillOff: { opacity: 0.5 },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 22,
    gap: 12,
    elevation: 6,
  },
  dialogPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  dialogPillText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: colors.accent,
  },
  dialogTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.ink,
  },
  dialogMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
  },
  dialogActions: {
    gap: 10,
    marginTop: 4,
  },
});
