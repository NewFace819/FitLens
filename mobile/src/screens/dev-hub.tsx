/** Home route replaces the temporary dev hub without changing App.tsx or shared routes. */
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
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
import { ActivityScreen as ActivityForm } from '../modules/activity/ActivityForm';
import { HomeScreen as HomeView } from '../modules/home/HomeView';
import { StepsScreen } from '../modules/home/StepsView';
import { Icon } from '../modules/home/Icon';
import { Button, styles as s, colors } from '../modules/home/primitives';
import { getHistory } from '../modules/history/history';
import { getProfile } from '../modules/profile/profile';
import { getRhythm } from '../modules/rhythm/rhythm';
import {
  getNextSession,
  getWeekSchedule,
  getWorkout,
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
export default function HomeScreen() {
  useStore();
  const nav = useAppNavigation();
  const activitySaveLock = useRef(false);
  const [activitySaving, setActivitySaving] = useState(false);
  const [date, setDate] = useState(toDateKey(new Date())),
    [overlay, setOverlay] = useState<'activity' | 'steps' | 'camera' | null>(null),
    [logDate, setLogDate] = useState(date),
    [pendingCameraEx, setPendingCameraEx] = useState<{ id: string; name: string; summary: string } | null>(null);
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
    .map(session => ({
      id: session.id,
      date: session.date,
      name: getWorkout(session.workoutId)?.title ?? 'Workout',
      exercises: getWorkout(session.workoutId)?.items.length,
      time: session.time,
    }));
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
  async function save(value: Activity) {
    if (activitySaveLock.current) return false;
    activitySaveLock.current = true;
    setActivitySaving(true);
    try {
      await saveActivityDurable(value);
      noteActivityMood(value.date);
      setOverlay(null);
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
      edges={['top', 'bottom']}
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
          workouts={history.map(h => ({
            date: h.date,
            durationSec: h.durationSec,
            sets: h.sets.length,
          }))}
          onDateChange={setDate}
          inProgress={inProgress}
          onResume={() => nav.navigate('Workout')}
          onPracticeCamera={() => setOverlay('camera')}
          onSession={id => {
            const session = getWeekSchedule(weekStartOf(date)).find(
              item => item.id === id,
            );
            if (session && session.date > toDateKey(new Date()))
              nav.navigate('Plan');
            else nav.navigate('Workout', { session: id });
          }}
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
        {date === toDateKey(new Date()) &&
          next &&
          !plans.some(p => p.date === date && p.id === next.id) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View plan"
              onPress={() => nav.navigate('Plan')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                padding: 18,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: '#dce3d4',
                backgroundColor: '#eeefe7',
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 15,
                  backgroundColor: '#dce6d1',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="plan" />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text
                  style={{ fontSize: 10, color: colors.muted, letterSpacing: 1 }}
                >
                  UP NEXT
                </Text>
                <Text style={s.heading}>
                  {getWorkout(next.workoutId)?.title ?? 'Workout'}
                </Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>
                  {next.date}
                  {next.time ? ' · ' + next.time : ''}
                </Text>
              </View>
              <Icon name="right" size={16} />
            </Pressable>
          )}
        <View
          style={{
            gap: 14,
            padding: 20,
            borderRadius: 24,
            backgroundColor: '#eeefe7',
          }}
        >
          <View style={s.row}>
            <Text style={s.heading}>Your rhythm</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {rhythm.streakWeeks} week streak
            </Text>
          </View>
          <Text style={s.body}>
            {rhythm.thisWeek.length} of {rhythm.goal} sessions this week
            {rhythm.paused ? ' · Paused' : ''}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: rhythm.goal }, (_, i) => (
              <View
                key={i}
                style={{
                  height: 6,
                  flex: 1,
                  borderRadius: 3,
                  backgroundColor:
                    i < rhythm.thisWeek.length ? '#739067' : '#dce2d4',
                }}
              />
            ))}
          </View>
          <View testID="home-strength" style={{ gap: 6 }}>
            <View style={s.row}>
              <Text style={s.body}>
                Strength · Level {strength.level} {strength.name}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {strengthHint(strength)}
              </Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Progress to the next strength level"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(strength.progress * 100) }}
              style={{ height: 6, borderRadius: 3, backgroundColor: '#dce2d4' }}
            >
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  width: `${Math.round(strength.progress * 100)}%`,
                  backgroundColor: '#c9822f',
                }}
              />
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              borderTopWidth: 1,
              borderTopColor: '#dce2d4',
              paddingTop: 4,
            }}
          >
            <Button
              quiet
              label="View rhythm"
              onPress={() => nav.navigate('Rhythm')}
            />
            <Button
              quiet
              label="Reminders"
              onPress={() => nav.navigate('Reminders')}
            />
          </View>
        </View>
        {__DEV__ && (
          <Button
            quiet
            label="Welcome introduction"
            onPress={() => nav.navigate('Welcome')}
          />
        )}
      </ScrollView>
      <Modal
        visible={overlay !== null}
        animationType="slide"
        onRequestClose={() => {
          if (!activitySaveLock.current) setOverlay(null);
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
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
              {overlay === 'activity' ? (
                <ActivityForm
                  key={logDate}
                  date={logDate}
                  save={save}
                  enabled
                />
              ) : overlay === 'steps' ? (
                <StepsScreen />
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
