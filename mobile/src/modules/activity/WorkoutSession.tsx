import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  StyleSheet,
  Text,
  View,
  type TextStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { WorkoutGlyph } from './WorkoutCards';
import {
  durationLabel,
  goalLabel,
  type OutdoorWorkout,
  type Recording,
} from './live-workout';

const paper = '#FBFCF8';
const ink = '#141927';
const soft = '#596275';
const green = '#397F00';
const ringTrack = '#DDECCD';
const circumference = 2 * Math.PI * 103;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function sf(
  face: 'Text' | 'Display' | 'Rounded',
  weight: 'Regular' | 'Medium' | 'Semibold' | 'Bold',
): TextStyle {
  const weights = {
    Regular: '400',
    Medium: '500',
    Semibold: '600',
    Bold: '700',
  } as const;
  return Platform.OS === 'android'
    ? { fontFamily: `SFPro${face}-${weight}` }
    : { fontWeight: weights[weight] };
}

export function WorkoutCountdown({
  workout,
  onDone,
  onCancel,
}: {
  workout: OutdoorWorkout;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [count, setCount] = useState(0);
  const fill = useSharedValue(0);
  const reduce = useReducedMotion();
  const ring = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - fill.value),
  }));

  useEffect(() => {
    const start = Date.now();
    if (reduce) fill.value = 1;
    else fill.value = withTiming(1, { duration: 650, easing: Easing.ease });
    const ready = setTimeout(() => {
      if (!reduce)
        fill.value = withTiming(0.005, {
          duration: 3000,
          easing: Easing.linear,
        });
    }, 850);
    const display = setInterval(() => {
      const elapsed = Date.now() - start;
      const number =
        elapsed < 850 ? 0 : Math.max(1, 3 - Math.floor((elapsed - 850) / 1000));
      setCount(number);
      if (reduce && number) fill.value = number / 3;
    }, 50);
    const done = setTimeout(() => {
      if (
        AppState.currentState === 'background' ||
        AppState.currentState === 'inactive'
      )
        onCancel();
      else onDone();
    }, 3850);
    const app = AppState.addEventListener('change', state => {
      if (state !== 'active') onCancel();
    });
    return () => {
      clearTimeout(ready);
      clearTimeout(done);
      clearInterval(display);
      cancelAnimation(fill);
      app.remove();
    };
    // A countdown is mounted once per attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.countdown} testID="workout-countdown">
      <WorkoutGlyph name={workout.kind} size={29} color={green} />
      <View style={styles.ring}>
        <Svg width="100%" height="100%" viewBox="0 0 224 224">
          <Defs>
            <LinearGradient
              id="countdownRing"
              x1="0%"
              y1="100%"
              x2="100%"
              y2="0%"
            >
              <Stop offset="0%" stopColor="#A7E924" />
              <Stop offset="100%" stopColor="#27CF3A" />
            </LinearGradient>
          </Defs>
          <Circle
            cx={112}
            cy={112}
            r={103}
            stroke={ringTrack}
            strokeWidth={14}
            fill="none"
          />
          <AnimatedCircle
            animatedProps={ring}
            cx={112}
            cy={112}
            r={103}
            rotation={-90}
            origin="112, 112"
            stroke="url(#countdownRing)"
            strokeWidth={14}
            strokeDasharray={circumference}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
        <View style={styles.ringText} pointerEvents="none">
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.countText, !count && styles.readyText]}
          >
            {count || 'Ready'}
          </Text>
        </View>
      </View>
      <Text style={styles.activity}>{workout.title}</Text>
    </View>
  );
}

function LiveClock({
  elapsedMs,
  running,
  fontSize,
}: {
  elapsedMs: number;
  running: boolean;
  fontSize: number;
}) {
  const [now, setNow] = useState(elapsedMs);
  useEffect(() => {
    const at = Date.now();
    if (!running) {
      setNow(elapsedMs);
      return;
    }
    const timer = setInterval(() => setNow(elapsedMs + Date.now() - at), 50);
    return () => clearInterval(timer);
  }, [elapsedMs, running]);
  const elapsed = durationLabel(now);
  const hundredths = String(Math.floor(now / 10) % 100).padStart(2, '0');
  return (
    <Text
      style={[styles.clock, { fontSize }, !running && styles.clockPaused]}
      maxFontSizeMultiplier={1.2}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.55}
      accessibilityLabel={elapsed}
    >
      {elapsed.replace(/^00:/, '')}.{hundredths}
    </Text>
  );
}

const dockEasing = Easing.bezier(0.22, 0.75, 0.24, 1);

function ControlIcon({
  name,
  color = '#272B29',
  size = 22,
}: {
  name: 'pause' | 'resume' | 'check' | 'camera' | 'lock' | 'unlock' | 'end';
  color?: string;
  size?: number;
}) {
  if (name === 'camera')
    return <WorkoutGlyph name="camera" size={size} color={color} />;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'pause' && (
        <>
          <Rect
            x="5.5"
            y="3.4"
            width="4.6"
            height="17.2"
            rx="1.15"
            fill={color}
          />
          <Rect
            x="13.9"
            y="3.4"
            width="4.6"
            height="17.2"
            rx="1.15"
            fill={color}
          />
        </>
      )}
      {name === 'end' && (
        <Path
          d="m5 5 14 14M19 5 5 19"
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      )}
      {name === 'resume' && (
        <Path
          d="M12 5a7.5 7.5 0 1 0 7.3 9.2M9.5 2 13 5l-3.5 3"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
      {name === 'check' && (
        <>
          <Circle cx="12" cy="12" r="9" fill={color} />
          <Path
            d="m8 12 2.7 2.8L16 9.5"
            stroke="#F6F7F6"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      )}
      {(name === 'lock' || name === 'unlock') && (
        <>
          <Rect
            x="6"
            y="10"
            width="12"
            height="10"
            rx="2.5"
            stroke={color}
            strokeWidth="1.7"
            fill="none"
          />
          <Path
            d={
              name === 'lock'
                ? 'M8.5 10V7a3.5 3.5 0 0 1 7 0v3'
                : 'M8.5 10V7a3.5 3.5 0 0 1 7 0'
            }
            stroke={color}
            strokeWidth="1.7"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </Svg>
  );
}

type LiveDockProps = {
  state: Recording;
  disabled: boolean;
  onPause: () => void;
  onEnd: () => void;
  onDevices: () => void;
  onCheckIn: () => void;
  hasPhoto: boolean;
  segment: number;
  markLap: () => void;
};

function LiveWorkoutDock({
  state,
  disabled,
  onPause,
  onEnd,
  onDevices,
  onCheckIn,
  hasPhoto,
  segment,
  markLap,
}: LiveDockProps) {
  const { width } = useWindowDimensions();
  const size = Math.min(width, 460);
  const compactWidth = size * 0.799;
  const openWidth = size * 0.918;
  const compactHeight = size * 0.183;
  const openHeight = size * 1.065;
  const travel = openHeight - compactHeight;
  const buttonSize = size * 0.1475;
  const openButtonScale = 1.116;
  // Center each circle in the rounded cap so the visible rim is even.
  const sideButtonInset = (compactHeight - buttonSize) / 2;
  const sideButtonShift = sideButtonInset - size * 0.002;
  const rowTop = size * 0.266;
  const paused = state.phase === 'paused';
  const [expanded, setExpanded] = useState(false);
  const settledOpen = useRef(false);
  const [locked, setLocked] = useState(false);
  const offset = useSharedValue(travel);
  const dragOrigin = useSharedValue(travel);
  const lockLift = useSharedValue(0);
  const unlockOffset = useSharedValue(0);
  const unlockGrab = useSharedValue(0);
  const unlockTouchX = useSharedValue(0);
  const unlockAcknowledged = useSharedValue(false);
  const unlockPending = useRef(false);
  const reduceMotion = useReducedMotion();
  const trackInset = sideButtonInset / 2;
  const trackHeight = buttonSize + trackInset * 2;
  const unlockDistance = compactWidth - buttonSize - trackInset * 4;
  const unlockThreshold = unlockDistance - Math.min(8, unlockDistance * 0.035);

  useEffect(() => {
    offset.value = settledOpen.current ? 0 : travel;
  }, [travel, offset]);

  const settle = useCallback(
    (open: boolean) => {
      settledOpen.current = open;
      setExpanded(open);
      const destination = open ? 0 : travel;
      offset.value = reduceMotion
        ? destination
        : withTiming(destination, { duration: 230, easing: dockEasing });
    },
    [offset, reduceMotion, travel],
  );

  const resetLock = useCallback(() => {
    setLocked(false);
    unlockPending.current = false;
    unlockAcknowledged.value = false;
    unlockOffset.value = 0;
  }, [unlockAcknowledged, unlockOffset]);

  const unlock = useCallback(() => {
    if (unlockPending.current) return;
    unlockPending.current = true;
    if (reduceMotion) {
      lockLift.value = 0;
      resetLock();
      return;
    }
    unlockAcknowledged.value = true;
    unlockOffset.value = unlockDistance;
    // Leave the open padlock in view before restoring the workout buttons.
    lockLift.value = withDelay(
      460,
      withTiming(0, { duration: 340, easing: dockEasing }, done => {
        if (done) scheduleOnRN(resetLock);
      }),
    );
  }, [
    lockLift,
    reduceMotion,
    resetLock,
    unlockAcknowledged,
    unlockDistance,
    unlockOffset,
  ]);

  function lockControls() {
    setLocked(true);
    lockLift.value = reduceMotion
      ? 1
      : withTiming(1, { duration: 230, easing: dockEasing });
    settle(false);
  }

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-5, 5])
        .onStart(() => {
          cancelAnimation(offset);
          dragOrigin.value = offset.value;
        })
        .onUpdate(event => {
          offset.value = Math.max(
            0,
            Math.min(travel, dragOrigin.value + event.translationY),
          );
        })
        .onEnd(event => {
          scheduleOnRN(
            settle,
            offset.value + event.velocityY * 0.1 < travel / 2,
          );
        })
        .onFinalize((_event, success) => {
          if (!success) scheduleOnRN(settle, expanded);
        }),
    [dragOrigin, expanded, offset, settle, travel],
  );

  const slideToUnlock = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-5, 5])
        .failOffsetY([-22, 22])
        .onBegin(event => {
          if (unlockAcknowledged.value) return;
          cancelAnimation(unlockOffset);
          unlockGrab.value = unlockOffset.value;
          unlockTouchX.value = event.absoluteX;
        })
        .onUpdate(event => {
          if (unlockAcknowledged.value) return;
          unlockOffset.value = Math.max(
            0,
            Math.min(
              unlockDistance,
              unlockGrab.value + event.absoluteX - unlockTouchX.value,
            ),
          );
        })
        .onFinalize((event, success) => {
          if (unlockAcknowledged.value) return;
          if (
            success &&
            unlockGrab.value + event.absoluteX - unlockTouchX.value >=
              unlockThreshold
          )
            scheduleOnRN(unlock);
          else
            unlockOffset.value = reduceMotion
              ? 0
              : withTiming(0, { duration: 210, easing: dockEasing });
        }),
    [
      reduceMotion,
      unlock,
      unlockAcknowledged,
      unlockDistance,
      unlockGrab,
      unlockOffset,
      unlockTouchX,
      unlockThreshold,
    ],
  );

  const backing = useAnimatedStyle(() => {
    const progress = 1 - offset.value / travel;
    return {
      top: offset.value - size * 0.155 * lockLift.value,
      left: (size - compactWidth - (openWidth - compactWidth) * progress) / 2,
      right: (size - compactWidth - (openWidth - compactWidth) * progress) / 2,
      borderRadius: compactHeight / 2 + size * 0.045 * progress,
    };
  });
  const movingRow = useAnimatedStyle(() => {
    const progress = 1 - offset.value / travel;
    return {
      transform: [
        {
          translateY:
            offset.value +
            progress * size * 0.037 -
            size * 0.155 * lockLift.value,
        },
      ],
    };
  });
  const handleMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
  }));
  const handleWidth = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 + 0.18 * (1 - offset.value / travel) }],
  }));
  const clockScale = useAnimatedStyle(() => ({
    transform: [
      { scaleX: 0.955 + 0.067 * (1 - offset.value / travel) },
      { scaleY: 1 + 0.168 * (1 - offset.value / travel) },
    ],
  }));
  const dockClearance = useAnimatedStyle(() => ({
    transform: [{ translateY: -size * 0.043 * (offset.value / travel) }],
  }));
  const leftButton = useAnimatedStyle(() => {
    const progress = 1 - offset.value / travel;
    return {
      transform: [
        { translateX: -sideButtonShift * progress },
        { scale: 1 + (openButtonScale - 1) * progress },
      ],
    };
  });
  const rightButton = useAnimatedStyle(() => {
    const progress = 1 - offset.value / travel;
    return {
      transform: [
        { translateX: sideButtonShift * progress },
        { scale: 1 + (openButtonScale - 1) * progress },
      ],
    };
  });
  const optionsMotion = useAnimatedStyle(() => ({
    opacity:
      Math.min(1, (travel - offset.value) / (size * 0.22)) *
      (1 - lockLift.value),
    transform: [{ translateY: offset.value }],
  }));
  const dim = useAnimatedStyle(() => ({
    opacity: 0.13 * (1 - offset.value / travel),
  }));
  const slideKnob = useAnimatedStyle(() => ({
    opacity: Math.min(1, lockLift.value * 1.3),
    transform: [{ translateX: unlockOffset.value }],
  }));
  const slideTrack = useAnimatedStyle(() => ({
    opacity:
      Math.max(0, 1 - unlockOffset.value / (unlockDistance * 0.95)) *
      lockLift.value,
  }));
  const slideLabel = useAnimatedStyle(() => ({
    opacity:
      Math.max(0, 1 - unlockOffset.value / (unlockDistance * 0.57)) *
      lockLift.value,
  }));
  const closedLock = useAnimatedStyle(() => ({
    opacity: unlockOffset.value >= unlockThreshold ? 0 : 1,
  }));
  const openLock = useAnimatedStyle(() => ({
    opacity: unlockOffset.value >= unlockThreshold ? 1 : 0,
  }));
  const workoutButtons = useAnimatedStyle(() => ({
    opacity: 1 - lockLift.value,
  }));
  const handleVisibility = useAnimatedStyle(() => ({
    opacity: unlockAcknowledged.value ? 1 : 1 - lockLift.value,
  }));

  const buttonFrame = {
    width: buttonSize,
    height: buttonSize,
    borderRadius: buttonSize / 2,
  };
  const actionFrame = { height: size * 0.162 };
  const actionLabel = [styles.dockLabel, { fontSize: size * 0.052 }];
  const headerFrame = {
    width: compactWidth,
    height: compactHeight,
    left: (size - compactWidth) / 2,
  };
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.liveDim, dim]} />
      <Animated.View
        pointerEvents="box-none"
        style={[styles.dockViewport, { bottom: size * 0.042 }, dockClearance]}
      >
        <View
          pointerEvents="box-none"
          style={{ width: size, height: openHeight }}
        >
          <Animated.View
            pointerEvents="none"
            style={[styles.dockBacking, backing]}
          />
          <Animated.View
            style={[
              styles.dockActions,
              {
                top: rowTop,
                left: size * 0.082,
                right: size * 0.082,
                gap: size * 0.0215,
              },
              optionsMotion,
            ]}
            pointerEvents={expanded && !locked ? 'auto' : 'none'}
            importantForAccessibility={
              expanded && !locked ? 'auto' : 'no-hide-descendants'
            }
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="End"
              disabled={disabled}
              onPress={onEnd}
              style={({ pressed }) => [
                styles.dockAction,
                styles.endAction,
                actionFrame,
                pressed && styles.actionPressed,
              ]}
            >
              <ControlIcon name="end" color="#9B313B" />
              <Text style={[actionLabel, styles.endLabel]}>End Workout</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onDevices}
              style={({ pressed }) => [
                styles.dockAction,
                actionFrame,
                pressed && styles.actionPressed,
              ]}
            >
              <WorkoutGlyph name="workoutSensors" size={22} color="#272B29" />
              <Text style={actionLabel}>Connected Devices</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                hasPhoto ? 'Retake check-in photo' : 'Take check-in photo'
              }
              disabled={disabled}
              onPress={onCheckIn}
              style={({ pressed }) => [
                styles.dockAction,
                actionFrame,
                pressed && styles.actionPressed,
              ]}
            >
              <ControlIcon name={hasPhoto ? 'check' : 'camera'} />
              <Text style={actionLabel}>
                {hasPhoto ? 'Retake Photo' : 'Check In'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Lock Controls"
              onPress={lockControls}
              style={({ pressed }) => [
                styles.dockAction,
                actionFrame,
                pressed && styles.actionPressed,
              ]}
            >
              <ControlIcon name="lock" />
              <Text style={actionLabel}>Lock Controls</Text>
            </Pressable>
          </Animated.View>
          <Animated.View
            pointerEvents="box-none"
            style={[styles.dockHeader, headerFrame, movingRow]}
          >
            <Animated.View
              pointerEvents="none"
              style={[styles.clockPosition, { width: size * 0.43 }, clockScale]}
            >
              <LiveClock
                elapsedMs={state.elapsedMs}
                running={!paused}
                fontSize={size * 0.0915}
              />
            </Animated.View>
            <Animated.View
              pointerEvents={locked ? 'none' : 'auto'}
              importantForAccessibility={
                locked ? 'no-hide-descendants' : 'auto'
              }
              style={[
                styles.dockSide,
                { left: sideButtonInset },
                leftButton,
                workoutButtons,
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={paused ? 'Resume' : 'Pause'}
                disabled={disabled || locked}
                onPress={() => {
                  if (paused) settle(false);
                  onPause();
                }}
                style={({ pressed }) => [
                  styles.round,
                  buttonFrame,
                  paused && styles.resumeButton,
                  pressed && styles.actionPressed,
                ]}
              >
                <ControlIcon
                  name={paused ? 'resume' : 'pause'}
                  color={paused ? '#735A23' : '#272B29'}
                  size={size * 0.087}
                />
              </Pressable>
            </Animated.View>
            <Animated.View
              pointerEvents={locked ? 'none' : 'auto'}
              importantForAccessibility={
                locked ? 'no-hide-descendants' : 'auto'
              }
              style={[
                styles.dockSide,
                { right: sideButtonInset },
                rightButton,
                workoutButtons,
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mark segment"
                disabled={disabled || paused || locked}
                onPress={markLap}
                style={({ pressed }) => [
                  styles.round,
                  buttonFrame,
                  pressed && styles.actionPressed,
                ]}
              >
                <View style={styles.lap}>
                  <Text style={styles.lapText}>{segment}</Text>
                </View>
              </Pressable>
            </Animated.View>
          </Animated.View>
          {locked && (
            <Animated.View
              accessible
              accessibilityLabel="Slide to unlock controls"
              accessibilityRole="adjustable"
              accessibilityActions={[
                { name: 'increment', label: 'Unlock controls' },
              ]}
              onAccessibilityAction={event => {
                if (event.nativeEvent.actionName === 'increment') unlock();
              }}
              style={[
                styles.unlockTrack,
                {
                  top: (compactHeight - trackHeight) / 2,
                  height: trackHeight,
                  left: headerFrame.left + trackInset,
                  right: headerFrame.left + trackInset,
                },
                handleMotion,
              ]}
            >
              <Animated.View
                pointerEvents="none"
                style={[styles.unlockRail, slideTrack]}
              />
              <Animated.Text
                pointerEvents="none"
                style={[styles.unlockLabel, slideLabel]}
              >
                Unlock Controls
              </Animated.Text>
              <GestureDetector gesture={slideToUnlock}>
                <Animated.View
                  collapsable={false}
                  style={[
                    styles.unlockKnob,
                    { left: trackInset },
                    buttonFrame,
                    slideKnob,
                  ]}
                >
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.lockSymbol, closedLock]}
                  >
                    <ControlIcon name="lock" />
                  </Animated.View>
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.lockSymbol, openLock]}
                  >
                    <ControlIcon name="unlock" />
                  </Animated.View>
                </Animated.View>
              </GestureDetector>
            </Animated.View>
          )}
          <GestureDetector gesture={pan}>
            <Animated.View
              collapsable={false}
              pointerEvents={locked ? 'none' : 'auto'}
              importantForAccessibility={
                locked ? 'no-hide-descendants' : 'auto'
              }
              style={[
                styles.handleTarget,
                {
                  left: size * 0.29,
                  right: size * 0.29,
                  height: compactHeight,
                },
                handleMotion,
                handleVisibility,
              ]}
            >
              <Pressable
                accessibilityRole="button"
                disabled={locked}
                accessibilityLabel="Workout controls"
                accessibilityState={{ expanded }}
                onPress={() => settle(!expanded)}
                style={styles.handleArea}
              >
                <Animated.View
                  style={[styles.handle, { width: size * 0.119 }, handleWidth]}
                />
              </Pressable>
            </Animated.View>
          </GestureDetector>
        </View>
      </Animated.View>
    </>
  );
}

export function LiveWorkoutScreen({
  state,
  disabled,
  onPause,
  onEnd,
  onDevices,
  onCheckIn,
  hasPhoto,
}: {
  state: Recording;
  disabled: boolean;
  onPause: () => void;
  onEnd: () => void;
  onDevices: () => void;
  onCheckIn: () => void;
  hasPhoto: boolean;
}) {
  const [laps, setLaps] = useState<number[]>([]);
  const paused = state.phase === 'paused';
  const speed =
    state.elapsedMs > 0 ? state.meters / (state.elapsedMs / 1000) : 0;
  const paceSeconds = speed > 0 ? Math.round(1000 / speed) : 0;
  const pace =
    paceSeconds > 0
      ? `${Math.floor(paceSeconds / 60)}′${String(paceSeconds % 60).padStart(
          2,
          '0',
        )}″`
      : '––′––″';
  const active =
    state.hasFix && state.activeKcal != null
      ? Math.floor(state.activeKcal)
      : '—';
  const goal = goalLabel({ type: state.goalType, value: state.goalValue });
  const goalStatus = state.reached
    ? state.goalType === 'calories'
      ? `✓ Goal reached · ${active} kcal estimated`
      : `✓ Goal reached · ${goal}`
    : state.goalType === 'calories'
    ? `${active} / ${state.goalValue} kcal · Estimated`
    : `Goal · ${goal}`;
  function markLap() {
    const last = laps.at(-1) ?? 0;
    const elapsed = state.elapsedMs - last;
    if (elapsed <= 0) return;
    setLaps([...laps, state.elapsedMs]);
    Alert.alert(`Segment ${laps.length + 1}`, durationLabel(elapsed));
  }

  return (
    <GestureHandlerRootView style={styles.session} testID="workout-live">
      <View pointerEvents="none" style={styles.liveIndicators}>
        <WorkoutGlyph name={state.kind} size={22} color={green} />
        <View style={[styles.dot, paused && styles.pausedDot]} />
      </View>
      <ScrollView
        style={styles.liveScroll}
        contentContainerStyle={styles.metrics}
      >
        <Text accessibilityLabel={state.title} style={styles.distance}>
          {state.gps
            ? state.meters < 1000
              ? Math.floor(state.meters)
              : (state.meters / 1000).toFixed(2)
            : '—'}
          {state.gps && (
            <Text style={styles.distanceUnit}>
              {state.meters < 1000 ? 'M' : 'KM'}
            </Text>
          )}
        </Text>
        <View style={styles.paceRow}>
          <Text style={styles.pace}>
            {state.kind === 'cycle'
              ? state.hasFix
                ? (speed * 3.6).toFixed(1)
                : '—'
              : pace}
          </Text>
          <Text style={styles.metricLabel}>
            {state.kind === 'cycle' ? 'AVERAGE\nSPEED' : 'AVERAGE\nPACE'}
          </Text>
        </View>
        <View style={styles.energyRow}>
          <View style={styles.energyCell}>
            <Text style={styles.energy}>{active}</Text>
            <Text style={styles.metricLabel}>ACTIVE KCAL</Text>
          </View>
          <View style={styles.energyCell}>
            <Text style={styles.energy}>—</Text>
            <Text style={styles.metricLabel}>TOTAL KCAL</Text>
          </View>
        </View>
        {state.gps && !state.hasFix && (
          <Text style={styles.note}>Waiting for GPS…</Text>
        )}
        {state.goalType !== 'open' && (
          <Text style={styles.note} accessibilityLiveRegion="polite">
            {goalStatus}
          </Text>
        )}
      </ScrollView>
      <LiveWorkoutDock
        state={state}
        disabled={disabled}
        onPause={onPause}
        onEnd={onEnd}
        onDevices={onDevices}
        onCheckIn={onCheckIn}
        hasPhoto={hasPhoto}
        segment={laps.length + 1}
        markLap={markLap}
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  countdown: {
    flex: 1,
    backgroundColor: paper,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
    paddingBottom: 12,
  },
  ring: { width: '66%', maxWidth: 245, aspectRatio: 1 },
  ringText: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    ...sf('Display', 'Medium'),
    fontSize: 65,
    color: ink,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  readyText: { fontSize: 42 },
  activity: { ...sf('Text', 'Semibold'), color: ink, fontSize: 19 },
  session: { flex: 1, backgroundColor: paper },
  liveScroll: { flex: 1 },
  metrics: { paddingHorizontal: 20, paddingTop: 110, paddingBottom: 16 },
  distance: {
    ...sf('Display', 'Semibold'),
    fontSize: 68,
    letterSpacing: -3,
    color: ink,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  distanceUnit: {
    ...sf('Display', 'Semibold'),
    fontSize: 32,
    letterSpacing: 0,
  },
  paceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 42,
  },
  pace: {
    ...sf('Display', 'Semibold'),
    fontSize: 43,
    color: ink,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  energyRow: { flexDirection: 'row', marginTop: 72, gap: 14 },
  energyCell: { flex: 1 },
  energy: {
    ...sf('Display', 'Semibold'),
    fontSize: 38,
    color: ink,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    ...sf('Text', 'Semibold'),
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 0.25,
    color: soft,
  },
  note: { ...sf('Text', 'Regular'), fontSize: 13, color: soft, marginTop: 17 },
  liveIndicators: {
    position: 'absolute',
    top: 15,
    left: 22,
    right: 22,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveDim: { ...StyleSheet.absoluteFill, backgroundColor: '#19213B' },
  dockViewport: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    overflow: 'hidden',
  },
  dockBacking: { position: 'absolute', bottom: 0, backgroundColor: '#E8EEF8' },
  dockHeader: {
    position: 'absolute',
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockSide: { position: 'absolute' },
  handleTarget: { position: 'absolute', top: 0 },
  handleArea: { flex: 1, alignItems: 'center', paddingTop: 5 },
  handle: { height: 3, borderRadius: 2, backgroundColor: '#73839C' },
  clockPosition: { alignItems: 'center' },
  clock: {
    ...sf('Rounded', 'Semibold'),
    color: '#8C5400',
    letterSpacing: -0.85,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  clockPaused: { color: '#526178' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E13C63' },
  pausedDot: { backgroundColor: '#959BAA' },
  round: {
    backgroundColor: '#D5E1F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeButton: { backgroundColor: '#FFE5A1' },
  dockActions: { position: 'absolute' },
  dockAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 999,
    backgroundColor: '#D9E4F5',
  },
  actionPressed: { opacity: 0.72 },
  endAction: { backgroundColor: '#FFD7E1' },
  dockLabel: { ...sf('Text', 'Medium'), color: '#252926' },
  endLabel: { color: '#A31646' },
  lap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.85,
    borderColor: '#272B29',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lapText: {
    ...sf('Text', 'Semibold'),
    fontSize: 14,
    color: '#272B29',
    includeFontPadding: false,
  },
  unlockTrack: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  unlockRail: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    backgroundColor: '#D9E4F5',
  },
  lockSymbol: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockKnob: {
    position: 'absolute',
    backgroundColor: '#BBCFEB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockLabel: { ...sf('Text', 'Medium'), fontSize: 14, color: '#545C56' },
});
