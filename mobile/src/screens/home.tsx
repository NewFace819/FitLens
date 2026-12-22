/** Home route replaces the temporary dev hub without changing App.tsx or shared routes. */
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Modal,
  ScrollView,
  Text,
  View,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppNavigation } from '../navigation';
import {
  getActivities,
  saveActivityDurable,
  type Activity,
} from '../modules/activity/activity';
import { WorkoutFlow, type WorkoutFlowHandle } from '../modules/activity/WorkoutFlow';
import { HomeScreen as HomeView, NextStepBar } from '../modules/home/HomeView';
import { nextStep } from '../modules/home/next-step';
import { StepsScreen } from '../modules/home/StepsView';
import { Button, styles as s, colors } from '../modules/home/primitives';
import { getHistory } from '../modules/history/history';
import { getProfile } from '../modules/profile/profile';
import { getMarkedDoneSessions, getRhythm } from '../modules/rhythm/rhythm';
import {
  getNextSession,
  getWeekSchedule,
  getWorkout,
  sessionWorkout,
} from '../modules/workouts/schedule';
import { getStore } from '../modules/workouts/store';
import { supportsCameraExercise } from '../modules/camera/camera-session';
import { getCameraExercise } from '../modules/camera/exercise-profiles';
import { noteActivityMood } from '../modules/mascot/mascot';
import { getStrength, strengthHint } from '../modules/mascot/strength';
import { toDateKey, weekStartOf } from '../shared/dates';
import { SAFETY_NOTICE } from '../shared/safety';
import { onStorageError } from '../shared/storage';
import ExerciseGuideButton from '../ui/exercise-guide';
import { ConfirmDialog } from '../ui/parts';
import { useStore } from '../ui/use-store';
import { getActiveTraining } from '../modules/training/training-service';
import { nativeHealthConnectAdapter, type HealthConnectAdapter } from '../modules/health/health-connect';
import { readTodaySteps, type TodaySteps } from '../modules/health/today-steps';
import { getStoredSteps, syncStepsHistory, type StepsByDate } from '../modules/health/steps-history';
import type { ActiveTraining } from '../modules/training/session-model';
import { exerciseCaution } from './WorkoutsScreen';

/** "Set 3 of 12 · 14 min" for the Home card; a workout ended but not yet saved says so. */
function inProgressCard(active: ActiveTraining) {
  const sets = active.training.exercises.flatMap(e => e.sets);
  const done = sets.filter(set => set.done).length;
  const minutes = Math.floor(active.elapsedMs / 60000);
  const detail = active.finishedAt
    ? 'Finished, not saved yet'
    : `${done} of ${sets.length} sets done · ${minutes} min${active.training.phase === 'paused' ? ' · Paused' : ''}`;
  return { title: active.title, detail };
}
export default function HomeScreen({
  healthAdapter = nativeHealthConnectAdapter,
}: { healthAdapter?: HealthConnectAdapter } = {}) {
  useStore();
  const nav = useAppNavigation();
  // Real steps for today from Health Connect, re-read when the app comes back to the front
  // (for example after connecting Health Connect in its own settings).
  const [steps, setSteps] = useState<TodaySteps>({ status: 'loading' });
  const [stepsHistory, setStepsHistory] = useState<StepsByDate>(() => getStoredSteps());
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      readTodaySteps(healthAdapter).then(next => {
        if (alive) setSteps(next);
      });
      syncStepsHistory(healthAdapter, 30).then(nextHistory => {
        if (alive) setStepsHistory(nextHistory);
      });
    };
    refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [healthAdapter]);
  const activitySaveLock = useRef(false);
  const workoutFlow = useRef<WorkoutFlowHandle>(null);
  const [activitySaving, setActivitySaving] = useState(false);
  const [date, setDate] = useState(toDateKey(new Date())),
    [overlay, setOverlay] = useState<'activity' | 'steps' | 'camera' | null>(null),
    [logDate, setLogDate] = useState(date),
    [pendingCameraEx, setPendingCameraEx] = useState<{ id: string; name: string; summary: string } | null>(null);
  // Follow the calendar day when the app stays open past midnight or comes back another day:
  // if Home was showing today it moves to the new today; a day the user picked stays picked.
  const [today, setToday] = useState(date);
  useEffect(() => {
    const roll = () => {
      const now = toDateKey(new Date());
      if (now === today) return;
      setDate(shown => (shown === today ? now : shown));
      setToday(now);
    };
    roll();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') roll();
    });
    const timer = setInterval(roll, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [today]);
  const cautionRegions = {
    profile: getProfile().avoidRegions,
  };
  useEffect(
    () => onStorageError(message => Alert.alert('Storage', message)),
    [],
  );
  const activities = getActivities(),
    history = getHistory(),
    rhythm = getRhythm(),
    strength = getStrength();
  const next = getNextSession();
  // A saved workout that needs recovery still opens Workout, which shows the recovery message.
  let inProgress: { title: string; detail: string } | null = null;
  try {
    const active = getActiveTraining();
    if (active) inProgress = inProgressCard(active);
  } catch {
    inProgress = { title: 'Unfinished workout', detail: 'Needs recovery' };
  }
  const plans = getWeekSchedule(weekStartOf(date))
    .filter(session => session.status === 'planned')
    .map(session => {
      const workout = getWorkout(session.workoutId);
      return {
        id: session.id,
        date: session.date,
        name: workout?.title ?? 'Workout',
        minutes: workout
          ? getStore().estimateMinutes(sessionWorkout(workout, session))
          : undefined,
        exercises: workout?.items.length,
        time: session.time,
      };
    });
  const todayKey = toDateKey(new Date());
  // Prefer a workout with sets; one stopped for pain before its first set is not "done", but it did happen.
  const historyToday = history.filter(h => h.date === todayKey);
  const latestToday = historyToday.find(h => h.sets.length > 0) ?? historyToday[0];
  const markedDone = getMarkedDoneSessions();
  const doneToday = latestToday
    ? { historyId: latestToday.id, stoppedForPain: latestToday.stoppedByPain }
    : markedDone.some(session => session.date === todayKey)
      ? { historyId: null }
      : null;
  const upNext = next ? { name: getWorkout(next.workoutId)?.title ?? 'Workout', date: next.date } : null;
  const step = nextStep({
    date,
    today: todayKey,
    live: inProgress,
    planned: date === todayKey ? plans.find(p => p.date === todayKey) : null,
    doneToday,
    week: { done: rhythm.thisWeek.length, goal: rhythm.goal },
    next: upNext,
  });
  function runStep() {
    const action = step.action;
    if (action.type === 'today') setDate(todayKey);
    else if (action.type === 'resume') nav.navigate('Workout');
    else if (action.type === 'start') nav.navigate('Workout', { session: action.sessionId });
    else if (action.type === 'recap') nav.navigate('Recap', { history: action.historyId });
    else nav.navigate('Plan', action.build ? { build: true } : undefined);
  }
  const records: Activity[] = [
    ...activities,
    ...history.map(h => ({
      id: h.id,
      type: 'other' as const,
      name: h.workoutTitle ?? getWorkout(h.workoutId)?.title ?? 'Workout',
      date: h.date,
      durationSec: h.durationSec,
      distanceKm: null,
      elevationM: null,
      note: '',
      effort: null,
      at: '',
      source: 'manual' as const,
    })),
  ];
  async function save(value: Activity, close = true) {
    if (activitySaveLock.current) return false;
    activitySaveLock.current = true;
    setActivitySaving(true);
    try {
      await saveActivityDurable(value);
      noteActivityMood(value.date);
      if (close) setOverlay(null);
      return true;
    } catch {
      Alert.alert(
        'Could not save',
        'Couldn’t save this activity on your device. Your entries are still here. Please try again.',
      );
      return false;
    } finally {
      activitySaveLock.current = false;
      setActivitySaving(false);
    }
  }
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.paper }}
      // The app dock sits below this screen and already pads the bottom inset.
      edges={['top']}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 24,
          gap: 16,
        }}
      >
        <HomeView
          onAccount={() => nav.navigate('Profile')}
          entries={records}
          plans={plans}
          workouts={[
            ...history.map(h => ({ date: h.date, durationSec: h.durationSec, sets: h.sets.length })),
            ...activities.map(a => ({ date: a.date, durationSec: a.durationSec, sets: 0, kind: 'activity' as const })),
          ]}
          date={date}
          onDateChange={setDate}
          inProgress={inProgress}
          onPracticeCamera={() => setOverlay('camera')}
          steps={steps}
          stepsHistory={stepsHistory}
          onConnectSteps={() => nav.navigate('Profile')}
          strength={{
            level: strength.level,
            name: strength.name,
            hint: strengthHint(strength),
            progress: strength.progress,
          }}
          week={{ done: rhythm.thisWeek.length, goal: rhythm.goal, paused: rhythm.paused }}
          onRhythm={() => nav.navigate('Rhythm')}
          next={upNext}
          doneToday={doneToday}
          go={destination =>
            destination === 'steps'
              ? setOverlay('steps')
              : nav.navigate(destination === 'plan' ? 'Plan' : 'Workouts')
          }
          onLog={day => {
            setLogDate(day);
            setOverlay('activity');
          }}
          error={false}
          retry={() => {}}
        />
      </ScrollView>
      <NextStepBar label={step.label} hint={step.hint} onPress={runStep} />
      <Modal
        visible={overlay !== null}
        animationType="slide"
        onRequestClose={() => {
          if (overlay === 'activity') workoutFlow.current?.back();
          else if (!activitySaveLock.current) setOverlay(null);
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
          {overlay === 'activity' ? (
            <WorkoutFlow
              ref={workoutFlow}
              date={logDate}
              saving={activitySaving}
              save={save}
              onClose={() => setOverlay(null)}
              onTab={route => {
                setOverlay(null);
                if (route !== 'Home') nav.navigate(route);
              }}
              stepsForDate={dayKey =>
                typeof stepsHistory[dayKey] === 'number'
                  ? stepsHistory[dayKey]
                  : dayKey === toDateKey(new Date()) && steps.status === 'steps'
                    ? steps.steps
                    : null
              }
              readCurrentSteps={async () => {
                const next = await readTodaySteps(healthAdapter);
                setSteps(next);
                return next.status === 'steps' ? next.steps : null;
              }}
            />
          ) : (
          <>
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: '#cdd6c5',
              marginTop: 10,
            }}
          />
          <View style={{ alignItems: 'flex-end', paddingHorizontal: 12 }}>
            <Button
              quiet
              label="Close ×"
              disabled={activitySaving}
              onPress={() => {
                if (!activitySaveLock.current) setOverlay(null);
              }}
            />
          </View>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 12 }}
            >
              {overlay === 'steps' ? (
                <StepsScreen today={steps} history={stepsHistory} initialDate={date} />
              ) : overlay === 'camera' ? (
                <>
                  <Text style={s.title}>Practice with camera</Text>
                  <Text style={s.body}>
                    Choose an exercise to test on-device rep counting. Video stays in RAM and is never saved.
                  </Text>
                  {getStore()
                    .listExercises()
                    .filter(ex => supportsCameraExercise(ex.id))
                    .map(ex => {
                      const warn = exerciseCaution(ex, cautionRegions);
                      const profile = getCameraExercise(ex.id);
                      const openCamera = () => {
                        setOverlay(null);
                        if (warn) {
                          setPendingCameraEx({ id: ex.id, name: ex.name, summary: warn.summary });
                          return;
                        }
                        nav.navigate('Camera', { exerciseId: ex.id });
                      };
                      return (
                        <View
                          key={ex.id}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                            padding: 16,
                            borderRadius: 20,
                            borderWidth: 1,
                            borderColor: '#dce3d4',
                            backgroundColor: '#eeefe7',
                          }}
                        >
                          <Pressable
                            testID={`camera-practice-${ex.id}`}
                            accessibilityRole="button"
                            accessibilityLabel={`Practice ${ex.name} with camera`}
                            onPress={openCamera}
                            style={{ flex: 1, gap: 4 }}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <Text style={s.heading}>{ex.name}</Text>
                              {profile ? (
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: '800',
                                    color: '#365B48',
                                    backgroundColor: '#dce6d1',
                                    paddingHorizontal: 8,
                                    paddingVertical: 2,
                                    borderRadius: 999,
                                  }}
                                >
                                  {profile.view}
                                </Text>
                              ) : null}
                            </View>
                            {profile ? (
                              <Text style={{ fontSize: 12, color: colors.ink }}>
                                {profile.setup}
                              </Text>
                            ) : null}
                            <Text style={{ fontSize: 12, color: colors.muted }}>
                              {ex.equipment.length ? ex.equipment.join(', ') : 'No equipment'} · Live rep counter
                            </Text>
                            {warn ? (
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#9e472a' }}>
                                ⚠ {warn.summary}
                              </Text>
                            ) : null}
                          </Pressable>
                          <ExerciseGuideButton exerciseId={ex.id} testID={`camera-guide-${ex.id}`} />
                        </View>
                      );
                    })}
                  <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>
                    Squats, curls, lateral raises, push-ups, and glute bridges are supported on-device.
                  </Text>
                </>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>
          </>
          )}
        </SafeAreaView>
      </Modal>
      <ConfirmDialog
        visible={pendingCameraEx !== null}
        eyebrow="HEADS UP"
        title="Heads up for your body"
        message={
          pendingCameraEx
            ? `${pendingCameraEx.name} ${pendingCameraEx.summary.toLowerCase()}.`
            : ''
        }
        note={SAFETY_NOTICE}
        cancelLabel="Cancel"
        confirmLabel="Practice anyway"
        tone="caution"
        cancelTestID="camera-caution-cancel"
        confirmTestID="camera-caution-confirm"
        onCancel={() => {
          setPendingCameraEx(null);
          setOverlay('camera');
        }}
        onConfirm={() => {
          const ex = pendingCameraEx;
          setPendingCameraEx(null);
          if (ex) nav.navigate('Camera', { exerciseId: ex.id });
        }}
      />
    </SafeAreaView>
  );
}
