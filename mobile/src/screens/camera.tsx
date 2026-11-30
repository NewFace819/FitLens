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
import { saveHistory } from '../modules/history/history';
import { toDateKey } from '../shared/dates';
import { Button } from '../modules/home/primitives';
import { ConfirmDialog } from '../ui/parts';

export default function CameraScreen() {
  const nav = useAppNavigation();
  const { params } = useAppRoute<'Camera'>();
  const [choosing, setChoosing] = useState(false);
  const [finishedReps, setFinishedReps] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const startedAtRef = useRef(Date.now());
  const routes = nav.getState().routes;
  const fromWorkout = routes[routes.length - 2]?.name === 'Workout';
  const activeExerciseId = params?.exerciseId ?? 'squat';
  const profile = getCameraExercise(activeExerciseId) ?? CAMERA_EXERCISES[0];

  const handlePracticeCheckIn = async () => {
    if (saving || finishedReps === null) return;
    setSaving(true);
    setSaveError('');
    try {
      const now = new Date();
      const durationSec = Math.max(
        1,
        Math.round((now.getTime() - startedAtRef.current) / 1000),
      );
      const reps = Math.max(0, Math.floor(finishedReps));
      const entry = await saveHistory({
        id: `hs-cam-${now.getTime()}`,
        sessionId: null,
        workoutId: `camera:${profile.catalogId}`,
        workoutTitle: `${profile.name} (Camera)`,
        date: toDateKey(now),
        durationSec,
        stoppedByPain: false,
        sets:
          reps > 0
            ? [{ exerciseId: profile.catalogId, kg: 0, reps: Math.min(999, reps) }]
            : [{ exerciseId: profile.catalogId, durationSec }],
        completedAt: now.toISOString(),
      });
      setFinishedReps(null);
      nav.replace('CheckIn', { history: entry.id, fromWorkout: true });
    } catch {
      setSaveError('Couldn’t save your practice session. Please try again.');
    } finally {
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
            setSaveError('');
            setFinishedReps(reps);
          }}
        />
      </ScrollView>
      <ConfirmDialog
        visible={finishedReps !== null}
        eyebrow="PRACTICE COMPLETE"
        title="Great practice!"
        message={
          finishedReps && finishedReps > 0
            ? `You completed ${finishedReps} ${finishedReps === 1 ? 'rep' : 'reps'} of ${profile.name}. Want to save and check in?`
            : `Finished practicing ${profile.name}. Want to save and check in?`
        }
        note={saveError || undefined}
        cancelLabel="Done"
        confirmLabel={saving ? 'Saving…' : 'Check in'}
        cancelTestID="camera-practice-done"
        confirmTestID="camera-practice-checkin"
        onCancel={() => {
          if (saving) return;
          setFinishedReps(null);
          goBackOrHome(nav);
        }}
        onConfirm={handlePracticeCheckIn}
      />
    </SafeAreaView>
  );
}
