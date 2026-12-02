import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  StyleSheet,
  View,
  type AppStateStatus,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  MASCOT_FACES,
  mixPath,
  type FaceData,
  type MascotMood,
} from './mascot-expression-data';

let instanceSeq = 0;
function useUniqueInstanceId(prefix: string) {
  const [id] = useState(() => `${prefix}_${++instanceSeq}_${Math.random().toString(36).slice(2, 6)}`);
  return id;
}

export type MascotContext = 'home' | 'check-in';

export interface MascotProps {
  mood?: MascotMood;
  size?: number;
  showGlow?: boolean;
  context?: MascotContext;
  color?: string;
  animated?: boolean;
  replayTrigger?: number;
  style?: StyleProp<ViewStyle>;
}

export function getMoodPalette(mood: MascotMood = 'happy') {
  const face = MASCOT_FACES[mood] || MASCOT_FACES.happy;
  return {
    core: face.core,
    edge: face.edge,
    soft: face.soft,
    accent: face.accent,
  };
}

interface GeometryState {
  left: string;
  right: string;
  mouth: string;
  eyeStroke: number;
  mouthFillOpacity: number;
  mouthStrokeOpacity: number;
  tongue: string | undefined;
  tongueOpacity: number;
  droopOpacity: number;
  sweatOpacity: number;
  hasDotEyes: boolean;
}

function getFaceGeometry(face: FaceData): GeometryState {
  return {
    left: face.left,
    right: face.right,
    mouth: face.mouth,
    eyeStroke: face.stroke,
    mouthFillOpacity: face.lineMouth ? 0 : 1,
    mouthStrokeOpacity: face.lineMouth ? 1 : 0,
    tongue: face.lineMouth ? undefined : face.tongue,
    tongueOpacity: !face.lineMouth && face.tongue ? 1 : 0,
    droopOpacity: face.droop ? 1 : 0,
    sweatOpacity: face.sweat ? 1 : 0,
    hasDotEyes: face.hasDotEyes,
  };
}

export function Mascot({
  mood = 'happy',
  size = 64,
  showGlow = size >= 72,
  context = 'home',
  color = '#17211f',
  animated = true,
  replayTrigger,
  style,
}: MascotProps) {
  const instanceId = useUniqueInstanceId('mascot');
  const [reduceMotion, setReduceMotion] = useState(true);
  const [appActive, setAppActive] = useState(true);

  // Active face palette data
  const activeFace = MASCOT_FACES[mood] || MASCOT_FACES.happy;

  // Geometry state for continuous smooth morphing / lerping
  const [geom, setGeom] = useState<GeometryState>(() => getFaceGeometry(activeFace));
  const currentGeomRef = useRef<GeometryState>(geom);
  currentGeomRef.current = geom;

  // Morph loop tracking
  const [isMorphing, setIsMorphing] = useState(false);
  const morphAnimFrameRef = useRef<number | null>(null);

  // Native animated values for glow and whole-face settle drift
  const settleAnim = useRef(new Animated.Value(0)).current;
  const glowFadeAnim = useRef(new Animated.Value(1)).current;

  // Dot-eye blink state
  const blinkAnim = useRef(new Animated.Value(1)).current;
  const [blinkScale, setBlinkScale] = useState(1);

  // Subscribe to accessibility reduce motion
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (mounted) setReduceMotion(enabled);
    });

    return () => {
      mounted = false;
      sub?.remove();
    };
  }, []);

  // Track app active state to pause animations when backgrounded
  useEffect(() => {
    const handleAppState = (nextState: AppStateStatus) => {
      setAppActive(nextState === 'active');
    };
    const sub = AppState.addEventListener('change', handleAppState);
    return () => {
      sub?.remove();
    };
  }, []);

  // Settle animation helper
  const triggerSettle = useCallback(() => {
    if (reduceMotion || !animated) {
      settleAnim.setValue(0);
      return;
    }
    const settleOffset = -Math.max(2, Math.min(6, (size / 130) * 4));
    settleAnim.setValue(settleOffset);
    Animated.timing(settleAnim, {
      toValue: 0,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [reduceMotion, animated, size, settleAnim]);

  // Replay trigger effect
  const prevReplayRef = useRef<number | undefined>(replayTrigger);
  useEffect(() => {
    if (replayTrigger !== undefined && replayTrigger !== prevReplayRef.current) {
      prevReplayRef.current = replayTrigger;
      triggerSettle();
    }
  }, [replayTrigger, triggerSettle]);

  // Handle mood transition with full vector morphing (shape + position lerp)
  const prevMoodRef = useRef<MascotMood>(mood);
  useEffect(() => {
    const moodChanged = prevMoodRef.current !== mood;
    prevMoodRef.current = mood;
    const targetFace = MASCOT_FACES[mood] || MASCOT_FACES.happy;
    const targetGeom = getFaceGeometry(targetFace);

    // If reduced motion or non-animated, snap instantly
    if (reduceMotion || !animated || !appActive) {
      if (morphAnimFrameRef.current) {
        cancelAnimationFrame(morphAnimFrameRef.current);
        morphAnimFrameRef.current = null;
      }
      setIsMorphing(false);
      setGeom(targetGeom);
      settleAnim.setValue(0);
      glowFadeAnim.setValue(1);
      return;
    }

    if (!moodChanged) {
      setIsMorphing(false);
      setGeom(targetGeom);
      glowFadeAnim.setValue(1);
      triggerSettle();
      return;
    }

    // Trigger settle and glow fade
    triggerSettle();
    glowFadeAnim.setValue(0);
    Animated.timing(glowFadeAnim, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();

    // Start requestAnimationFrame vector lerp
    if (morphAnimFrameRef.current) {
      cancelAnimationFrame(morphAnimFrameRef.current);
    }

    setIsMorphing(true);
    const startGeom = { ...currentGeomRef.current };
    const startTime = Date.now();
    const duration = 360;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const rawT = Math.min(1, elapsed / duration);
      // Cubic ease-out: 1 - (1 - t)^3
      const t = 1 - Math.pow(1 - rawT, 3);

      // A closed silhouette and an open stroke have different topology.
      // Fade the outgoing mouth out before drawing the incoming one.
      const switchesMouthType = startGeom.mouth.endsWith('Z') !== targetGeom.mouth.endsWith('Z');
      const mouthShape = rawT < 0.4 ? startGeom : targetGeom;
      const mouthVisibility = rawT < 0.4 ? 1 - rawT / 0.4 : (rawT - 0.4) / 0.6;
      const tongueOpacity = startGeom.tongueOpacity +
        (targetGeom.tongueOpacity - startGeom.tongueOpacity) * t;
      const nextGeom: GeometryState = {
        left: mixPath(startGeom.left, targetGeom.left, t),
        right: mixPath(startGeom.right, targetGeom.right, t),
        mouth: switchesMouthType ? mouthShape.mouth : mixPath(startGeom.mouth, targetGeom.mouth, t),
        eyeStroke: startGeom.eyeStroke + (targetGeom.eyeStroke - startGeom.eyeStroke) * t,
        mouthFillOpacity: switchesMouthType
          ? mouthShape.mouthFillOpacity * mouthVisibility
          : startGeom.mouthFillOpacity + (targetGeom.mouthFillOpacity - startGeom.mouthFillOpacity) * t,
        mouthStrokeOpacity: switchesMouthType
          ? mouthShape.mouthStrokeOpacity * mouthVisibility
          : startGeom.mouthStrokeOpacity + (targetGeom.mouthStrokeOpacity - startGeom.mouthStrokeOpacity) * t,
        tongue: switchesMouthType ? mouthShape.tongue : startGeom.tongue && targetGeom.tongue
          ? mixPath(startGeom.tongue, targetGeom.tongue, t)
          : targetGeom.tongue ?? startGeom.tongue,
        tongueOpacity: switchesMouthType ? mouthShape.tongueOpacity * mouthVisibility : tongueOpacity,
        droopOpacity: startGeom.droopOpacity + (targetGeom.droopOpacity - startGeom.droopOpacity) * t,
        sweatOpacity: startGeom.sweatOpacity + (targetGeom.sweatOpacity - startGeom.sweatOpacity) * t,
        hasDotEyes: rawT >= 0.5 ? targetGeom.hasDotEyes : startGeom.hasDotEyes,
      };

      setGeom(nextGeom);

      if (rawT < 1) {
        morphAnimFrameRef.current = requestAnimationFrame(tick);
      } else {
        setGeom(targetGeom);
        setIsMorphing(false);
        morphAnimFrameRef.current = null;
      }
    };

    morphAnimFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (morphAnimFrameRef.current) {
        cancelAnimationFrame(morphAnimFrameRef.current);
        morphAnimFrameRef.current = null;
      }
    };
  }, [mood, reduceMotion, animated, appActive, triggerSettle, glowFadeAnim, settleAnim]);

  // Dot-eye blink cycle (runs only when idle and current face has dot eyes)
  useEffect(() => {
    if (!animated || reduceMotion || !appActive || !geom.hasDotEyes || isMorphing) {
      setBlinkScale(1);
      return;
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let runningAnimation: Animated.CompositeAnimation | null = null;
    let isCancelled = false;

    const listenerId = blinkAnim.addListener(({ value }) => {
      if (!isCancelled) {
        setBlinkScale(value);
      }
    });

    const scheduleNextBlink = () => {
      if (isCancelled) return;
      const delay = 3500 + Math.random() * 3000;
      timeoutId = setTimeout(() => {
        if (isCancelled) return;
        runningAnimation = Animated.sequence([
          Animated.timing(blinkAnim, {
            toValue: 0.1,
            duration: 70,
            easing: Easing.in(Easing.quad),
            useNativeDriver: false,
          }),
          Animated.timing(blinkAnim, {
            toValue: 1.0,
            duration: 90,
            easing: Easing.out(Easing.quad),
            useNativeDriver: false,
          }),
        ]);
        runningAnimation.start(({ finished }) => {
          runningAnimation = null;
          if (finished && !isCancelled) {
            scheduleNextBlink();
          }
        });
      }, delay);
      if (timeoutId && typeof (timeoutId as any).unref === 'function') {
        (timeoutId as any).unref();
      }
    };

    scheduleNextBlink();

    return () => {
      isCancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (runningAnimation) runningAnimation.stop();
      blinkAnim.removeListener(listenerId);
      blinkAnim.stopAnimation();
      blinkAnim.setValue(1);
    };
  }, [geom.hasDotEyes, isMorphing, animated, reduceMotion, appActive, blinkAnim]);

  const height = (size * 145) / 220;
  const clipId = `mouth_clip_${instanceId}`;

  // Glow geometry & multi-stop feathered gradient calculation
  const isCheckIn = context === 'check-in';
  const glowMultiplier = isCheckIn ? 3.4 : 2.05;
  const glowSize = Math.round(size * glowMultiplier);
  const glowHeight = Math.round(glowSize * 0.82);

  const coreOpacity = isCheckIn ? 0.58 : 0.25;
  const edgeOpacity = isCheckIn ? 0.30 : 0.14;
  const softOpacity = isCheckIn ? 0.12 : 0.05;

  const glowId = `glow_${instanceId}_${mood}`;

  const gradientStops = [
    <Stop key="stop-0" offset="0%" stopColor={activeFace.core} stopOpacity={coreOpacity} />,
    <Stop key="stop-23" offset="23%" stopColor={activeFace.core} stopOpacity={coreOpacity * 0.85} />,
    <Stop key="stop-40" offset="40%" stopColor={activeFace.edge} stopOpacity={edgeOpacity} />,
    <Stop key="stop-68" offset="68%" stopColor={activeFace.soft} stopOpacity={softOpacity} />,
    <Stop key="stop-88" offset="88%" stopColor={activeFace.soft} stopOpacity={softOpacity * 0.3} />,
    <Stop key="stop-100" offset="100%" stopColor={activeFace.soft} stopOpacity={0} />,
  ];

  const currentBlink = geom.hasDotEyes && !isMorphing ? blinkScale : 1;

  return (
    <View style={[styles.container, { width: size, height }, style]}>
      {/* Broad Feathered Atmospheric Glow */}
      {showGlow ? (
        <Animated.View
          style={[
            styles.glowWrap,
            {
              width: glowSize,
              height: glowHeight,
              left: (size - glowSize) / 2,
              top: (height - glowHeight) / 2,
              opacity: animated && !reduceMotion ? glowFadeAnim : 1,
            },
          ]}
          pointerEvents="none"
        >
          <Svg width="100%" height="100%" viewBox="0 0 240 210" preserveAspectRatio="none">
            <Defs>
              <RadialGradient
                id={glowId}
                cx="46%"
                cy="42%"
                rx="46%"
                ry="42%"
              >
                {gradientStops}
              </RadialGradient>
              <RadialGradient id={`${glowId}_wash`} cx="58%" cy="59%" rx="42%" ry="41%">
                <Stop offset="0%" stopColor={activeFace.accent ?? activeFace.edge} stopOpacity={coreOpacity * 0.72} />
                <Stop offset="45%" stopColor={activeFace.accent ?? activeFace.edge} stopOpacity={edgeOpacity * 0.65} />
                <Stop offset="100%" stopColor={activeFace.edge} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="240" height="210" fill={`url(#${glowId})`} />
            <Rect x="0" y="0" width="240" height="210" fill={`url(#${glowId}_wash)`} />
          </Svg>
        </Animated.View>
      ) : null}

      {/* Face Layer with Native Settling Motion (natural per-expression organic asymmetry) */}
      <Animated.View
        style={[
          styles.faceLayer,
          animated && !reduceMotion ? { transform: [{ translateY: settleAnim }] } : undefined,
        ]}
      >
        <Svg width={size} height={height} viewBox="0 0 220 145">
            <Defs>
              <ClipPath id={clipId}>
                <Path d={geom.mouth} />
              </ClipPath>
            </Defs>
            <G>
              {/* Blink around the center of the current dot geometry. */}
              <G originX={activeFace.leftDot?.cx ?? 47} originY={activeFace.leftDot?.cy ?? 43} scaleY={currentBlink}>
                <Path
                  d={geom.left}
                  fill="none"
                  stroke={color}
                  strokeWidth={geom.eyeStroke}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </G>

              <G originX={activeFace.rightDot?.cx ?? 172} originY={activeFace.rightDot?.cy ?? 47} scaleY={currentBlink}>
                <Path
                  d={geom.right}
                  fill="none"
                  stroke={color}
                  strokeWidth={geom.eyeStroke}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </G>

              {/* Mouth: smooth shape lerp + position motion + opacity blend */}
              <Path
                d={geom.mouth}
                fill={color}
                fillOpacity={geom.mouthFillOpacity}
                stroke={color}
                strokeOpacity={geom.mouthStrokeOpacity}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Soft tongue */}
              {geom.tongue && geom.tongueOpacity > 0.01 ? (
                <Path
                  d={geom.tongue}
                  clipPath={`url(#${clipId})`}
                  fill="#ee9884"
                  fillOpacity={geom.tongueOpacity}
                />
              ) : null}

              {/* Droop / drool */}
              {geom.droopOpacity > 0.01 ? (
                <Path
                  d="M108 92 C120 80 141 89 140 106 C140 121 133 134 123 134 C111 132 124 106 108 103Z"
                  fill="#e98578"
                  opacity={geom.droopOpacity}
                />
              ) : null}

              {/* Sweat bead */}
              {geom.sweatOpacity > 0.01 ? (
                <Path
                  d="M201 51 C201 51 194 62 194 66 C194 75 207 75 208 67 C208 62 201 51 201 51Z"
                  fill="#87b4cb"
                  opacity={geom.sweatOpacity}
                />
              ) : null}
            </G>
          </Svg>
        </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceLayer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
