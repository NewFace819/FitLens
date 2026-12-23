import { toDateKey, weekStartOf } from '../../shared/dates';
import { newId } from '../../shared/ids';
import { KEYS, read, updateDurable } from '../../shared/storage';
import { saveHistory, type HistoryEntry } from '../history/history';
import { getExercise } from '../workouts/exercises';
import {
  getWorkout,
  getSession,
  getWeekSchedule,
  sessionWorkout,
  markSessionDoneDurable,
  markSessionSkippedDurable,
} from '../workouts/schedule';
import { completedSets } from './training-model';
import {
  restoreTraining,
  startTraining,
  type ActiveTraining,
} from './session-model';

export function getActiveTraining(): ActiveTraining | null {
  const raw = read<unknown>(KEYS.activeTraining, null);
  if (raw === null) return null;
  const session = restoreTraining(raw);
  if (!session)
    throw new Error(
      'The saved workout needs recovery. Its data has been kept.',
    );
  return session;
}

export async function saveActiveTraining(
  session: ActiveTraining,
): Promise<ActiveTraining> {
  const valid = restoreTraining(session);
  if (!valid) throw new Error('Invalid workout snapshot.');
  return updateDurable(KEYS.activeTraining, raw => {
    const previous = raw == null ? null : restoreTraining(raw);
    if (raw != null && !previous)
      throw new Error('Saved workout needs recovery.');
    if (
      previous &&
      (previous.id !== valid.id ||
        previous.workoutId !== valid.workoutId ||
        previous.sessionId !== valid.sessionId ||
        previous.revision > valid.revision ||
        (previous.revision === valid.revision &&
          JSON.stringify(previous) !== JSON.stringify(valid)) ||
        (previous.finishedAt !== null &&
          JSON.stringify(previous) !== JSON.stringify(valid)))
    ) {
      throw new Error('A newer workout snapshot is already saved.');
    }
    return valid;
  });
}

/**
 * Today's planned session for this workout, if any. A workout started from the Workouts tab
 * (not from the plan) still counts for the plan: finishing it marks that session done.
 */
export function plannedTodayFor(workoutId: string, nowMs = Date.now()) {
  const today = toDateKey(new Date(nowMs));
  return getWeekSchedule(weekStartOf(today))
    .filter(s => s.date === today && s.status === 'planned' && s.workoutId === workoutId)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))[0] ?? null;
}

export async function beginWorkout(
  params: { workout?: string; session?: string; exercise?: string },
  restSec?: number,
  nowMs = Date.now(),
  replace?: Pick<ActiveTraining, 'id' | 'revision'>,
): Promise<ActiveTraining> {
  if (!replace && getActiveTraining())
    throw new Error('Resume or discard the current workout first.');
  if (restSec !== undefined && (!Number.isInteger(restSec) || restSec < 0 || restSec > 3600))
    throw new Error('Choose a rest time from 0 to 3600 seconds.');
  if (params.exercise && (params.session || params.workout))
    throw new Error('Choose either a workout or a single exercise.');

  let startInput: Parameters<typeof startTraining>[0];
  if (params.exercise) {
    const ex = getExercise(params.exercise);
    if (!ex) throw new Error('Exercise is unavailable.');
    startInput = {
      id: newId('hs'),
      workoutId: `quick:${ex.id}`,
      sessionId: null,
      title: ex.name,
      plan: [
        {
          exerciseId: ex.id,
          setCount: ex.defaults?.sets ?? 3,
          restSec: restSec ?? ex.defaults?.rest ?? 60,
          targetReps: ex.defaults?.reps ?? '8–12',
        },
      ],
    };
  } else {
    const scheduled = params.session
      ? getSession(params.session)
      : params.workout
        ? plannedTodayFor(params.workout, nowMs)
        : null;
    if (params.session && !scheduled)
      throw new Error('Scheduled session no longer exists.');
    if (scheduled && params.workout && params.workout !== scheduled.workoutId)
      throw new Error('Workout and schedule do not match.');
    const template = getWorkout(scheduled?.workoutId ?? params.workout ?? '');
    // A planned session runs as Plan shows it: longer to fill the chosen minutes, lighter after a hard or pain week.
    const workout = template && scheduled ? sessionWorkout(template, scheduled) : template;
    if (!workout || workout.items.some(item => !getExercise(item.exerciseId)))
      throw new Error('Workout is unavailable.');
    startInput = {
      id: newId('hs'),
      workoutId: workout.id,
      sessionId: scheduled?.id ?? null,
      title: workout.title,
      plan: workout.items.map(item => ({
        exerciseId: item.exerciseId,
        setCount: item.sets,
        restSec: restSec ?? item.rest,
        targetReps: item.reps,
      })),
    };
  }
  const session = startTraining(startInput, nowMs);
  if (!session) throw new Error('Workout plan is invalid.');
  if (!replace) return saveActiveTraining(session);

  // Validate the replacement before changing the existing checkpoint. If the
  // write fails or another screen changes the workout, its snapshot stays put.
  return updateDurable(KEYS.activeTraining, raw => {
    const active = restoreTraining(raw);
    if (!active || active.id !== replace.id || active.revision !== replace.revision || active.finishedAt)
      throw new Error('The active workout has changed. Reopen Training and try again.');
    return session;
  });
}

/** Call only after explicit user confirmation. Does not erase history/reviews. */
export async function discardTraining(id: string): Promise<void> {
  await updateDurable(KEYS.activeTraining, raw => {
    const current = raw == null ? null : restoreTraining(raw);
    if (
      raw != null &&
      (!current || current.id !== id || current.finishedAt !== null)
    ) {
      throw new Error(
        'Cannot discard this workout. Retry saving its result instead.',
      );
    }
    return null;
  });
}

/**
 * Removes an unfinished workout whose saved data can no longer be read. Without this the user could
 * never start another workout. Call only after explicit confirmation; a readable one is refused.
 */
export async function discardDamagedTraining(): Promise<void> {
  await updateDurable(KEYS.activeTraining, raw => {
    if (raw != null && restoreTraining(raw))
      throw new Error('This workout can still be opened. Reopen Training and try again.');
    return null;
  });
}

export type Completion = {
  history: HistoryEntry | null;
  missingSession: boolean;
};
const completing = new Map<string, Promise<Completion>>();

/** Durable checkpoint → history → schedule → clear. Every step is safe to retry. */
export function completeWorkout(session: ActiveTraining): Promise<Completion> {
  const running = completing.get(session.id);
  if (running) return running;
  const operation = finish(session);
  completing.set(session.id, operation);
  operation.finally(() => completing.delete(session.id)).catch(() => undefined);
  return operation;
}

async function finish(session: ActiveTraining): Promise<Completion> {
  const valid = restoreTraining(session);
  if (!valid || !valid.finishedAt)
    throw new Error('Finish the workout before saving its result.');
  await saveActiveTraining(valid);
  const sets = completedSets(valid.training);
  const stoppedByPain = valid.training.phase === 'stopped';
  let history: HistoryEntry | null = null;
  let missingSession = false;
  if (sets.length || stoppedByPain) {
    history = await saveHistory({
      id: valid.id,
      workoutId: valid.workoutId,
      workoutTitle: valid.title,
      sessionId: valid.sessionId,
      date: toDateKey(new Date(valid.finishedAt)),
      durationSec: Math.floor(valid.elapsedMs / 1000),
      stoppedByPain,
      ...(stoppedByPain ? { stoppedExerciseId: valid.training.exercises[valid.training.exerciseIndex].exerciseId } : {}),
      sets,
      completedAt: valid.finishedAt,
    });
    // A session counts as done only with at least one set (the same rule as Rhythm and History).
    // Stopped for pain before that: the session is over for today, but it is not a done session.
    if (valid.sessionId)
      missingSession = (await (sets.length
        ? markSessionDoneDurable(valid.sessionId)
        : markSessionSkippedDurable(valid.sessionId))) === null;
  }
  await updateDurable(KEYS.activeTraining, raw => {
    const current = restoreTraining(raw);
    if (raw != null && (!current || current.id !== valid.id))
      throw new Error('The active workout changed. Its data has been kept.');
    return null;
  });
  return { history, missingSession };
}
