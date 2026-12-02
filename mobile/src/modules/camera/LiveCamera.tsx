import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  PermissionsAndroid,
  Pressable,
  Text,
  View,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import Svg, { Line, Circle } from 'react-native-svg';
import { useIsFocused } from '@react-navigation/native';
import { NativePoseCamera, hasNativePoseCamera } from './NativePoseCamera';
import {
  CameraSession,
  supportsCameraExercise,
  unrotateLandmark,
  type PoseFrame,
  type CameraSnapshot,
} from './camera-session';
import { CAMERA_EXERCISES, getCameraExercise } from './exercise-profiles';
import { Button } from '../home/primitives';
import { Icon } from '../home/Icon';
const empty: CameraSnapshot = {
  reps: 0,
  angle: null,
  isDown: false,
  visible: false,
  ready: false,
};
export function LiveCamera({
  exerciseId,
  targetReps,
  onBack,
  onFinish,
  fromWorkout = true,
}: {
  exerciseId: string;
  targetReps?: number;
  onBack: () => void;
  /** Opened from a workout's set (true) or from Home's camera practice (false): changes the way-back wording. */
  fromWorkout?: boolean;
  onFinish: (reps: number) => void;
}) {
  const focused = useIsFocused();
  const sessionRef = useRef<CameraSession | null>(null);
  if (sessionRef.current === null) {
    const initial = new CameraSession(exerciseId);
    initial.start();
    sessionRef.current = initial;
  }
  const session = sessionRef.current;
  const finishLock = useRef(false);
  const [finished, setFinished] = useState(false);
  const [permission, setPermission] = useState<
      'checking' | 'granted' | 'denied' | 'blocked'
    >('checking'),
    [foreground, setForeground] = useState(
      AppState.currentState !== 'background' &&
        AppState.currentState !== 'inactive',
    ),
    [front, setFront] = useState(false),
    [mode, setMode] = useState<'running' | 'paused'>('running'),
    [pose, setPose] = useState(empty),
    [frame, setFrame] = useState<PoseFrame | null>(null),
    [error, setError] = useState(''),
    [received, setReceived] = useState(false),
    [restart, setRestart] = useState(0),
    [size, setSize] = useState({ width: 1, height: 1 });
  const profile = getCameraExercise(exerciseId) ?? CAMERA_EXERCISES[0];
  const valid = supportsCameraExercise(exerciseId);
  const requestingPermission = useRef(false);
  const target =
    Number.isInteger(targetReps) && targetReps! > 0 ? targetReps : null;
  const active =
    permission === 'granted' &&
    focused &&
    foreground &&
    !error &&
    mode !== 'paused' &&
    !finished &&
    valid;
  useEffect(() => {
    let mounted = true;
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA).then(
      granted => {
        if (mounted) setPermission(granted ? 'granted' : 'denied');
      },
    );
    const sub = AppState.addEventListener('change', state => {
      setForeground(state === 'active');
      if (state !== 'active') {
        if (!requestingPermission.current) {
          setPose(session.pause());
          setMode(previous => (previous === 'running' ? 'paused' : previous));
        }
      } else
        PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA).then(
          granted => {
            if (mounted) setPermission(granted ? 'granted' : 'denied');
          },
        );
    });
    return () => {
      mounted = false;
      sub.remove();
      session.pause();
    };
  }, [session]);
  useEffect(() => {
    if (!focused) {
      setPose(session.pause());
      setMode(previous => (previous === 'running' ? 'paused' : previous));
    }
  }, [focused, session]);
  useEffect(() => {
    if (!active || received) return;
    const timeout = setTimeout(
      () =>
        setError(
          'No camera frames received. Try restarting the camera or switching cameras.',
        ),
      20000,
    );
    return () => clearTimeout(timeout);
  }, [active, received]);
  async function request() {
    requestingPermission.current = true;
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Camera for rep counting',
          message:
            'FitLens processes your pose on this device. Video is never saved or uploaded.',
          buttonPositive: 'Continue',
          buttonNegative: 'Not now',
        },
      );
      setPermission(
        result === PermissionsAndroid.RESULTS.GRANTED
          ? 'granted'
          : result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
          ? 'blocked'
          : 'denied',
      );
    } catch {
      setError('Camera permission could not be requested. Try again.');
    } finally {
      requestingPermission.current = false;
    }
  }
  function retry() {
    setError('');
    setReceived(false);
    setRestart(n => n + 1);
    if (mode === 'paused') {
      session.resume();
      setMode('running');
    }
  }
  function toggleFront() {
    setPose(session.pause());
    if (mode === 'running') session.resume();
    setFrame(null);
    setFront(value => !value);
    setReceived(false);
    setError('');
  }
  function onFrame(value: PoseFrame) {
    if (!active) return;
    setReceived(true);
    setFrame(value);
    setPose(session.frame(value));
  }
  function pause() {
    setPose(session.pause());
    setMode('paused');
  }
  function resume() {
    session.resume();
    setMode('running');
    setReceived(false);
    setError('');
  }
  const label = error
    ? 'Camera unavailable'
    : mode === 'paused'
    ? 'Paused'
    : !received
    ? 'Preparing camera…'
    : !pose.visible
    ? profile.framing
    : !pose.ready
    ? profile.baseline
    : pose.isDown
    ? profile.returnCue
    : profile.startCue;
  const extraRotation = frame?.rotation ?? 0;
  const swapped = extraRotation === 90 || extraRotation === 270;
  const displayWidth = frame ? (swapped ? frame.height : frame.width) : 1;
  const displayHeight = frame ? (swapped ? frame.width : frame.height) : 1;
  const scale = frame
    ? Math.min(size.width / displayWidth, size.height / displayHeight)
    : 1;
  const offsetX = frame ? (size.width - displayWidth * scale) / 2 : 0,
    offsetY = frame ? (size.height - displayHeight * scale) / 2 : 0;
  const point = (index: number) => {
    const p = frame?.landmarks[index];
    if (!p || p.visibility === undefined || p.visibility < 0.5) return null;
    const mapped = unrotateLandmark(p.x, p.y, extraRotation);
    return {
      x: offsetX + (front ? 1 - mapped.x : mapped.x) * displayWidth * scale,
      y: offsetY + mapped.y * displayHeight * scale,
    };
  };
  return (
    <View style={s.page}>
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          style={s.round}
        >
          <Icon name="left" />
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.kicker}>ON-DEVICE CAMERA</Text>
          <Text style={s.title}>{profile.name} counter</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch camera"
          onPress={toggleFront}
          style={s.round}
        >
          <Text style={{ fontSize: 24, color: '#344d3d' }}>⇄</Text>
        </Pressable>
      </View>
      {!valid ? (
        <View style={s.message}>
          <Text style={s.title}>Exercise not supported yet</Text>
          <Text style={s.body}>
            {fromWorkout
              ? `This camera counter does not support ${exerciseId}. Return to your workout to log reps by hand.`
              : `This camera counter does not support ${exerciseId} yet. Pick another exercise to practise.`}
          </Text>
          <Button label={fromWorkout ? 'Back to workout' : 'Go back'} onPress={onBack} />
        </View>
      ) : !hasNativePoseCamera ? (
        <View style={s.message}>
          <Text style={s.title}>Camera build required</Text>
          <Text style={s.body}>
            Install the latest Android APK to enable on-device pose detection.
          </Text>
          {/* Without this the only way out was the small back arrow at the top. */}
          <Button label={fromWorkout ? 'Back to workout' : 'Go back'} onPress={onBack} />
        </View>
      ) : permission !== 'granted' ? (
        <View style={s.message}>
          <Text style={s.title}>A little room to move.</Text>
          <Text style={s.body}>
            {profile.setup} Leave enough room to move within the camera view.
          </Text>
          <Text style={s.body}>
            Camera frames stay on this device. Nothing is recorded or uploaded.
          </Text>
          {permission === 'checking' ? (
            <ActivityIndicator />
          ) : (
            <Button
              label={
                permission === 'blocked' ? 'Open app settings' : 'Enable camera'
              }
              onPress={
                permission === 'blocked'
                  ? () => {
                      void Linking.openSettings();
                    }
                  : () => {
                      void request();
                    }
              }
            />
          )}
          <Button quiet label="Not now" onPress={onBack} />
        </View>
      ) : (
        <>
          <View
            style={s.preview}
            onLayout={event => setSize(event.nativeEvent.layout)}
          >
            <NativePoseCamera
              key={restart}
              style={StyleSheet.absoluteFill}
              active={active}
              front={front}
              onPose={event => onFrame(event.nativeEvent)}
              onCameraError={event => {
                setError(event.nativeEvent.message);
                setPose(session.pause());
                setMode(previous =>
                  previous === 'running' ? 'paused' : previous,
                );
              }}
            />
            <Svg
              pointerEvents="none"
              width={size.width}
              height={size.height}
              style={StyleSheet.absoluteFill}
            >
              {profile.edges.map(([a, b]) => {
                const p = point(a),
                  q = point(b);
                return p && q ? (
                  <Line
                    key={a + '-' + b}
                    x1={p.x}
                    y1={p.y}
                    x2={q.x}
                    y2={q.y}
                    stroke="#d8ecac"
                    strokeWidth={4}
                  />
                ) : null;
              })}
              {Array.from(
                new Set(profile.edges.flatMap(edge => [...edge])),
              ).map(i => {
                const p = point(i);
                return p ? (
                  <Circle key={i} cx={p.x} cy={p.y} r={5} fill="#fff9ec" />
                ) : null;
              })}
            </Svg>
            <View pointerEvents="none" style={s.overlay}>
              <Text style={s.live}>
                {active ? `● LIVE · ${profile.view}` : 'CAMERA PAUSED'}
              </Text>
              <View style={s.repBubble}>
                <Text style={s.count} accessibilityLiveRegion="polite">
                  {pose.reps}
                </Text>
                <Text style={s.repLabel}>
                  {target ? `of ${target} reps` : 'reps'}
                </Text>
              </View>
            </View>
            {!received && active && (
              <ActivityIndicator style={s.spinner} color="#fff9ec" />
            )}
          </View>
          <View
            accessibilityLiveRegion="polite"
            style={[
              s.feedback,
              { backgroundColor: error ? '#f5e4d7' : '#e3ead9' },
            ]}
          >
            <Text style={s.feedbackTitle}>{label}</Text>
            <Text style={s.body}>
              {error ||
                (mode === 'paused'
                  ? 'Resume when you are ready. Camera is off.'
                  : pose.visible
                  ? pose.angle === null || !pose.ready
                    ? profile.baseline
                    : `${profile.angleName} angle ${Math.round(
                        pose.angle,
                      )}° · Auto-counting. Move at your own pace.`
                  : profile.setup)}
            </Text>
          </View>
          {error && <Button label="Retry camera" onPress={retry} />}
          <View style={{ gap: 8 }}>
            <View style={s.actions}>
              <View style={{ flex: 1 }}>
                <Button
                  label={mode === 'paused' ? 'Resume' : 'Pause'}
                  disabled={!!error || finished}
                  onPress={mode === 'paused' ? resume : pause}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  quiet
                  label="Reset"
                  disabled={finished}
                  onPress={() =>
                    Alert.alert(
                      'Reset count?',
                      'This clears reps in the current camera session only.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Reset',
                          onPress: () => {
                            setPose(session.start());
                            setMode('running');
                          },
                        },
                      ],
                    )
                  }
                />
              </View>
            </View>
            <Button
              label={`Done · ${pose.reps} reps`}
              disabled={finished}
              onPress={() => {
                if (finishLock.current) return;
                finishLock.current = true;
                const result = session.pause();
                setPose(result);
                setMode('paused');
                setFinished(true);
                onFinish(result.reps);
              }}
            />
          </View>
          <Text style={s.note}>
            Counts movement repetitions, not exercise form. Stop if you feel
            pain.
          </Text>
        </>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  page: { gap: 14, padding: 16, paddingBottom: 28, backgroundColor: '#faf7ed' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 4,
  },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e9eddf',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: '#687c66',
    fontWeight: '700',
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
    color: '#293d34',
    letterSpacing: -0.5,
  },
  body: { fontSize: 13, lineHeight: 20, color: '#63735d' },
  message: {
    padding: 24,
    gap: 18,
    borderRadius: 26,
    backgroundColor: '#eeefe7',
    marginTop: 24,
  },
  preview: {
    height: 390,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#1e3027',
  },
  overlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 16,
    alignItems: 'flex-start',
    gap: 12,
  },
  live: {
    fontSize: 10,
    letterSpacing: 1,
    color: '#fff9ec',
    backgroundColor: '#1e3027b0',
    padding: 8,
    borderRadius: 10,
  },
  repBubble: {
    backgroundColor: '#f7f6f2ed',
    borderRadius: 20,
    padding: 14,
    minWidth: 84,
    alignItems: 'center',
  },
  count: { fontSize: 44, lineHeight: 48, color: '#29483b', fontWeight: '700' },
  repLabel: { fontSize: 11, color: '#63735d' },
  spinner: { position: 'absolute', left: 0, right: 0, top: '50%' },
  feedback: { borderRadius: 20, padding: 16, gap: 5 },
  feedbackTitle: { fontSize: 17, fontWeight: '600', color: '#344d3d' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  note: { fontSize: 11, lineHeight: 17, color: '#7a8973', textAlign: 'center' },
});
