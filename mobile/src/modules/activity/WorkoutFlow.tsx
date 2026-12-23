import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getBodyProfile, saveBodyProfile } from '../profile/body-profile';
import { colors } from '../../ui/theme';
import { Button } from '../home/primitives';
import type { TabRoute } from '../home/Dock';
import { ActivityScreen } from './ActivityForm';
import { deleteCheckInPhoto, takeCheckInPhoto } from '../checkin/photo';
import { getActivities, type Activity } from './activity';
import {
  canSpeak,
  changeRecording,
  clearRecordingPhoto,
  clearRecordingReview,
  currentRecording,
  defaultSettings,
  openBluetooth,
  openMusic,
  outdoorWorkouts,
  readWorkoutSettings,
  recordingGps,
  recordingPhoto,
  recordingReview,
  saveRecordingPhoto,
  saveRecordingReview,
  saveWorkoutSettings,
  startRecording,
  workoutEntry,
  type Goal,
  type OutdoorWorkout,
  type Recording,
  type WorkoutSettings,
} from './live-workout';
import { WorkoutCards } from './WorkoutCards';
import { WorkoutTargets, type TargetsHandle } from './WorkoutTargets';
import { LiveWorkoutScreen, WorkoutCountdown } from './WorkoutSession';
import { WorkoutSummary } from './WorkoutSummary';
import type { ReviewFields } from './WorkoutReviewFields';
import { xuanHuongSample } from './xuan-huong-sample';

type Props = {
  date: string;
  saving: boolean;
  save: (entry: Activity, close?: boolean) => Promise<boolean>;
  onClose: () => void;
  onTab: (route: TabRoute) => void;
  stepsForDate?: (dayKey: string) => number | null;
  readCurrentSteps?: () => Promise<number | null>;
};
export type WorkoutFlowHandle = { back: () => void };

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again.';
}

export const WorkoutFlow = forwardRef<WorkoutFlowHandle, Props>(
  function WorkoutFlowView({ date, saving, save, onClose, onTab, stepsForDate, readCurrentSteps }, ref) {
    const [manual, setManual] = useState(false);
    const [settings, setSettings] = useState(readWorkoutSettings);
    const [goalsFor, setGoalsFor] = useState<OutdoorWorkout | null>(null);
    const [weightRequest, setWeightRequest] = useState<{
      workout: OutdoorWorkout;
      goal: Goal;
    } | null>(null);
    const [countdown, setCountdown] = useState<{
      workout: OutdoorWorkout;
      start: () => Promise<Recording>;
    } | null>(null);
    const [recording, setRecording] = useState<Recording | null>(null);
    const [busy, setBusy] = useState(false);
    const [sample, setSample] = useState<Recording | null>(null);
    const [samplePhotoUri, setSamplePhotoUri] = useState<string>();
    const samplePhoto = useRef<string | undefined>(undefined);
    const previewActive = useRef(false);
    const [sampleFields, setSampleFields] = useState<ReviewFields>({
      note: '',
      effort: null,
    });
    const [review, setReview] = useState<{
      id: string;
      fields: ReviewFields;
    } | null>(null);
    const locked = useRef(false);
    const targets = useRef<TargetsHandle>(null);
    const revision = useRef(0);

    const cleanSamplePhoto = useCallback(() => {
      previewActive.current = false;
      const uri = samplePhoto.current;
      samplePhoto.current = undefined;
      if (uri) deleteCheckInPhoto(uri);
    }, []);

    const closeSample = useCallback(() => {
      cleanSamplePhoto();
      setSamplePhotoUri(undefined);
      setSample(null);
    }, [cleanSamplePhoto]);

    useEffect(() => cleanSamplePhoto, [cleanSamplePhoto]);

    useImperativeHandle(
      ref,
      () => ({
        back() {
          if (locked.current || saving) return;
          if (sample) {
            closeSample();
            return;
          }
          if (countdown) {
            setCountdown(null);
            return;
          }
          if (targets.current?.back()) return;
          if (manual) setManual(false);
          else onClose();
        },
      }),
      [closeSample, countdown, manual, onClose, sample, saving],
    );

    const polling = recording?.phase === 'running';
    useEffect(() => {
      let active = true;
      const refresh = async () => {
        if (locked.current) return;
        const observed = revision.current;
        try {
          const fresh = await currentRecording();
          if (active && observed === revision.current) setRecording(fresh);
        } catch {
          // Keep the last snapshot when the service is temporarily busy.
        }
      };
      refresh();
      const app = AppState.addEventListener('change', state => {
        if (state === 'active') refresh();
      });
      const timer = polling
        ? setInterval(() => {
            if (AppState.currentState === 'active') refresh();
          }, 500)
        : undefined;
      return () => {
        active = false;
        app.remove();
        if (timer !== undefined) clearInterval(timer);
      };
    }, [polling]);

    async function perform(action: () => Promise<void>) {
      if (locked.current) return;
      locked.current = true;
      revision.current++;
      setBusy(true);
      try {
        await action();
      } catch (error) {
        Alert.alert('Workout', message(error));
      } finally {
        locked.current = false;
        setBusy(false);
      }
    }

    function configure(
      workout: OutdoorWorkout,
      update: Partial<WorkoutSettings>,
    ) {
      const next = {
        ...settings,
        [workout.kind]: {
          ...(settings[workout.kind] ?? defaultSettings),
          ...update,
        },
      };
      if (saveWorkoutSettings(next)) setSettings(next);
    }

    async function begin(
      workout: OutdoorWorkout,
      target?: Goal,
      weightKg?: number,
    ) {
      const existing = await currentRecording();
      if (existing) {
        setRecording(existing);
        return;
      }
      const config = settings[workout.kind] ?? defaultSettings;
      const goal = target ?? config.goal;
      weightKg = weightKg ?? getBodyProfile().weightKg;
      if (goal.type === 'calories' && weightKg == null) {
        setWeightRequest({ workout, goal });
        return;
      }
      const gps = await recordingGps();
      if (gps) {
        setCountdown({
          workout,
          start: () =>
            startRecording(workout, goal, true, config.voice, weightKg),
        });
        return;
      }
      if (goal.type === 'distance' || goal.type === 'calories') {
        Alert.alert(
          'Precise location is needed',
          `Turn on precise location and GPS to start a ${
            goal.type === 'calories' ? 'kilocalorie' : 'distance'
          } goal.`,
        );
        return;
      }
      Alert.alert('Location unavailable', 'You can still record your time.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Record time only',
          onPress: () =>
            setCountdown({
              workout,
              start: () => startRecording(workout, goal, false, config.voice),
            }),
        },
      ]);
    }

    async function toggleVoice(workout: OutdoorWorkout) {
      const enabled = (settings[workout.kind] ?? defaultSettings).voice;
      if (!enabled && !(await canSpeak())) {
        Alert.alert(
          'Voice cues unavailable',
          'Set up a text-to-speech engine in Android settings.',
        );
        return;
      }
      configure(workout, { voice: !enabled });
    }

    async function deleteUnsavedPhoto(uri: string | undefined) {
      if (uri && !getActivities().some(entry => entry.photoUri === uri)) {
        await deleteCheckInPhoto(uri);
      }
    }

    async function captureWorkoutPhoto(id: string) {
      const previous = recordingPhoto(id);
      const uri = await takeCheckInPhoto();
      if (!uri) return;
      try {
        const fresh = await currentRecording();
        if (fresh?.id !== id) {
          throw new Error('This workout is no longer available.');
        }
        await saveRecordingPhoto(id, uri);
        setRecording(fresh);
      } catch (error) {
        if (uri !== previous) await deleteUnsavedPhoto(uri);
        throw error;
      }
      if (previous !== uri) await deleteUnsavedPhoto(previous);
    }

    function previewWorkout(kind: Recording['kind'] = 'walk') {
      previewActive.current = true;
      setSampleFields({ note: '', effort: null });
      setSample(xuanHuongSample(kind));
    }

    async function captureSamplePhoto() {
      const uri = await takeCheckInPhoto();
      if (!uri) return;
      if (!previewActive.current) {
        await deleteCheckInPhoto(uri);
        return;
      }
      const previous = samplePhoto.current;
      samplePhoto.current = uri;
      setSamplePhotoUri(uri);
      if (previous !== uri) await deleteCheckInPhoto(previous);
    }

    async function storeWorkout(state: Recording) {
      if (await save(workoutEntry(state), false)) {
        await changeRecording(state.id, 'clear');
        setRecording(null);
        await Promise.allSettled([
          clearRecordingPhoto(state.id),
          clearRecordingReview(),
        ]);
        onClose();
      }
    }

    async function discardWorkout(id: string) {
      const photoUri = recordingPhoto(id);
      setRecording(await changeRecording(id, 'clear'));
      await Promise.all([
        clearRecordingPhoto(id),
        clearRecordingReview(),
        deleteUnsavedPhoto(photoUri),
      ]);
    }

    if (countdown && !recording) {
      return (
        <WorkoutCountdown
          workout={countdown.workout}
          onCancel={() => setCountdown(null)}
          onDone={() =>
            perform(async () => {
              try {
                setRecording(await countdown.start());
              } finally {
                setCountdown(null);
              }
            })
          }
        />
      );
    }

    if (sample) {
      return (
        <WorkoutSummary
          state={sample}
          fields={sampleFields}
          sample
          busy={busy}
          photoUri={samplePhotoUri}
          onCapture={() => perform(captureSamplePhoto)}
          onChange={async fields => setSampleFields(fields)}
          onClose={closeSample}
          onSave={closeSample}
          onDiscard={closeSample}
        />
      );
    }

    if (recording?.phase === 'finished') {
      const id = recording.id;
      return (
        <WorkoutSummary
          key={id}
          state={recording}
          fields={review?.id === id ? review.fields : recordingReview(id)}
          busy={busy || saving}
          onClose={onClose}
          photoUri={recordingPhoto(id)}
          onCapture={() => perform(() => captureWorkoutPhoto(id))}
          onChange={async fields => {
            await saveRecordingReview(id, fields);
            setReview({ id, fields });
          }}
          onSave={() => perform(() => storeWorkout(recording))}
          onDiscard={() =>
            Alert.alert('Discard workout?', 'This recording will be deleted.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Discard',
                style: 'destructive',
                onPress: () => perform(() => discardWorkout(id)),
              },
            ])
          }
        />
      );
    }

    if (recording) {
      return (
        <LiveWorkoutScreen
          key={recording.id}
          state={recording}
          disabled={busy || saving}
          onDevices={devices}
          hasPhoto={!!recordingPhoto(recording.id)}
          onCheckIn={() => perform(() => captureWorkoutPhoto(recording.id))}
          onPause={() =>
            perform(async () => {
              setRecording(
                await changeRecording(
                  recording.id,
                  recording.phase === 'paused' ? 'resume' : 'pause',
                ),
              );
            })
          }
          onEnd={() =>
            Alert.alert(
              'End workout?',
              'You can review your activity before saving.',
              [
                { text: 'Keep workout', style: 'cancel' },
                {
                  text: 'End workout',
                  onPress: () =>
                    perform(async () => {
                      setRecording(
                        await changeRecording(recording.id, 'finish'),
                      );
                    }),
                },
              ],
            )
          }
        />
      );
    }

    if (manual) {
      return (
        <ActivityScreen
          date={date}
          enabled={!saving}
          save={save}
          onClose={() => setManual(false)}
          stepsForDate={stepsForDate}
          readCurrentSteps={readCurrentSteps}
        />
      );
    }

    function devices() {
      Alert.alert(
        'Heart rate devices',
        'You can pair a device in Android Bluetooth settings. This workout view currently records time and GPS.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Bluetooth settings', onPress: () => perform(openBluetooth) },
        ],
      );
    }

    return (
      <>
        <WorkoutTargets
          ref={targets}
          workout={goalsFor}
          settings={(goalsFor && settings[goalsFor.kind]) || defaultSettings}
          onClose={() => setGoalsFor(null)}
          onDevices={devices}
          onMusic={() => perform(openMusic)}
          onVoice={() => {
            if (goalsFor) perform(() => toggleVoice(goalsFor));
          }}
          onStart={goal => {
            if (goalsFor) perform(() => begin(goalsFor, goal));
          }}
          onChange={update => {
            if (goalsFor && !locked.current) configure(goalsFor, update);
          }}
          onTab={route => {
            if (!locked.current) onTab(route);
          }}
        >
          <WorkoutCards
            active={!goalsFor}
            onPreview={__DEV__ ? () => previewWorkout() : undefined}
            onPreviewOptions={
              __DEV__
                ? () => {
                    Alert.alert(
                      'Preview workout',
                      'Choose a live workout summary.',
                      outdoorWorkouts.slice(1).map(workout => ({
                        text: workout.title,
                        onPress: () => previewWorkout(workout.kind),
                      })),
                    );
                  }
                : undefined
            }
            settings={settings}
            onManual={() => {
              if (!locked.current) setManual(true);
            }}
            onDevices={devices}
            onMusic={() => perform(openMusic)}
            onVoice={workout => perform(() => toggleVoice(workout))}
            onGoal={workout => {
              if (!locked.current) setGoalsFor(workout);
            }}
            onStart={workout => perform(() => begin(workout))}
          />
        </WorkoutTargets>
        {weightRequest && (
          <WorkoutWeightPrompt
            onCancel={() => setWeightRequest(null)}
            onContinue={weightKg => {
              setWeightRequest(null);
              perform(async () => {
                if (!(await saveBodyProfile({ weightKg }))) {
                  Alert.alert('Weight not saved', 'This workout will still use the weight you entered.');
                }
                await begin(weightRequest.workout, weightRequest.goal, weightKg);
              });
            }}
          />
        )}
      </>
    );
  },
);

function WorkoutWeightPrompt({
  onCancel,
  onContinue,
}: {
  onCancel: () => void;
  onContinue: (weightKg: number) => void;
}) {
  const [input, setInput] = useState('');
  const kilograms = Number(input.trim().replace(',', '.'));
  const valid = kilograms >= 20 && kilograms <= 400;
  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.weightBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.weightCard} accessibilityViewIsModal>
          <Text style={styles.weightTitle}>Body weight</Text>
          <Text style={styles.subheading}>
            FitLens uses your weight and movement to estimate active calories
            for this workout and saves it in Body Profile.
          </Text>
          <TextInput
            accessibilityLabel="Body weight in kilograms"
            keyboardType="decimal-pad"
            autoFocus
            placeholder="Weight in kg"
            placeholderTextColor={colors.muted}
            value={input}
            onChangeText={setInput}
            style={styles.weightInput}
            maxLength={7}
          />
          <Button
            label="Start workout"
            disabled={!valid}
            onPress={() => onContinue(kilograms)}
          />
          <Button label="Cancel" quiet onPress={onCancel} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  weightBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#0005',
  },
  weightCard: {
    backgroundColor: colors.background,
    borderRadius: 24,
    padding: 20,
    gap: 12,
  },
  weightTitle: { color: colors.ink, fontSize: 22, fontWeight: '700' },
  weightInput: {
    color: colors.ink,
    borderColor: '#D7DCD1',
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    fontSize: 17,
  },
  subheading: { color: colors.muted, fontSize: 16 },
});
