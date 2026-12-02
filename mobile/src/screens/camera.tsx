import React, { useRef, useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions } from '@react-navigation/native';
import { useAppNavigation, useAppRoute, goBackOrHome } from '../navigation';
import { LiveCamera } from '../modules/camera/LiveCamera';
import {
  CAMERA_EXERCISES,
  getCameraExercise,
} from '../modules/camera/exercise-profiles';
import { saveHistory, type HistoryEntry } from '../modules/history/history';
import { newId } from '../shared/ids';
import { toDateKey } from '../shared/dates';
import { Button } from '../modules/home/primitives';
import { ConfirmDialog } from '../ui/parts';

export default function CameraScreen() {
  const nav = useAppNavigation();
  const { params } = useAppRoute<'Camera'>();
  const [choosing, setChoosing] = useState(false);
  const [finishedPractice, setFinishedPractice] = useState<{
    entry: HistoryEntry;
    reps: number;
    name: string;
  } | null>(null);
  const pendingPractice = useRef<typeof finishedPractice>(null);
  const saveLock = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const startedAtRef = useRef(Date.now());
  const routes = nav.getState().routes;
  const fromWorkout = routes[routes.length - 2]?.name === 'Workout';
  const activeExerciseId = params?.exerciseId ?? 'squat';
  const profile = getCameraExercise(activeExerciseId) ?? CAMERA_EXERCISES[0];

  const handlePracticeCheckIn = async () => {
    const result = pendingPractice.current;
    if (saveLock.current || !result) return;
    saveLock.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const entry = await saveHistory(result.entry);
      nav.replace('CheckIn', { history: entry.id, fromWorkout: true });
      pendingPractice.current = null;
      setFinishedPractice(null);
    } catch {
      setSaveError('Couldn’t save your practice session. Please try again.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#faf7ed' }}>
      <ScrollView>
        {!fromWorkout && (
          <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 8 }}>
            <Button
              quiet
              label={
                choosing ? 'Close exercise list' : 'Choose camera exercise'
              }
              onPress={() => setChoosing(value => !value)}
            />
            {choosing && (
              <>
                <Text style={{ color: '#63735d' }}>
                  Changing exercise starts a new count.
                </Text>
                {CAMERA_EXERCISES.map(ex => (
                  <Button
                    key={ex.id}
                    label={ex.name}
                    onPress={() => {
                      if (ex.catalogId !== activeExerciseId)
                        startedAtRef.current = Date.now();
                      nav.setParams({ exerciseId: ex.catalogId });
                      setChoosing(false);
                    }}
                  />
                ))}
              </>
            )}
          </View>
        )}
        <LiveCamera
          key={activeExerciseId}
          exerciseId={activeExerciseId}
          targetReps={params?.targetReps}
          onBack={() => goBackOrHome(nav)}
          fromWorkout={fromWorkout}
          onFinish={reps => {
            const currentRoutes = nav.getState().routes;
            const previous = currentRoutes[currentRoutes.length - 2];
            if (previous?.name === 'Workout') {
              nav.dispatch({
                ...CommonActions.setParams({ cameraReps: reps }),
                source: previous.key,
              });
              goBackOrHome(nav);
              return;
            }
            if (pendingPractice.current) return;
            const now = new Date();
            const durationSec = Math.max(
              1,
              Math.round((now.getTime() - startedAtRef.current) / 1000),
            );
            const result = {
              reps,
              name: profile.name,
              entry: {
                id: newId('hs'),
                sessionId: null,
                workoutId: `camera:${profile.catalogId}`,
                workoutTitle: `${profile.name} (Camera)`,
                date: toDateKey(now),
                durationSec,
                stoppedByPain: false,
                sets:
                  reps > 0
                    ? [{ exerciseId: profile.catalogId, kg: 0, reps }]
                    : [{ exerciseId: profile.catalogId, durationSec }],
                completedAt: now.toISOString(),
              } satisfies HistoryEntry,
            };
            pendingPractice.current = result;
            setSaveError('');
            setFinishedPractice(result);
          }}
        />
      </ScrollView>
      <ConfirmDialog
        visible={finishedPractice !== null}
        eyebrow="PRACTICE COMPLETE"
        title="Great practice!"
        message={
          finishedPractice && finishedPractice.reps > 0
            ? `You completed ${finishedPractice.reps} ${
                finishedPractice.reps === 1 ? 'rep' : 'reps'
              } of ${finishedPractice.name}. Want to save and check in?`
            : `Finished practicing ${
                finishedPractice?.name ?? profile.name
              }. Want to save and check in?`
        }
        note={saveError || undefined}
        cancelLabel="Done"
        confirmLabel={saving ? 'Saving…' : 'Check in'}
        cancelTestID="camera-practice-done"
        confirmTestID="camera-practice-checkin"
        onCancel={() => {
          if (saveLock.current) return;
          pendingPractice.current = null;
          setFinishedPractice(null);
          goBackOrHome(nav);
        }}
        onConfirm={handlePracticeCheckIn}
      />
    </SafeAreaView>
  );
}
