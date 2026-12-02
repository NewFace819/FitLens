import React, { useEffect } from 'react';
import { Dimensions, Image, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

const welcomeWash = [
  ['#9BAAF5', '18%', '12%', '70%', '78%', 0.3],
  ['#BCA3ED', '54%', '4%', '62%', '66%', 0.23],
  ['#F0B4CB', '90%', '17%', '58%', '74%', 0.28],
] as const;

function WelcomeWash() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        {welcomeWash.map(([color, cx, cy, rx, ry, opacity], index) => (
          <RadialGradient
            key={color}
            id={`welcome${index}`}
            cx={cx}
            cy={cy}
            rx={rx}
            ry={ry}
          >
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop
              offset="0.52"
              stopColor={color}
              stopOpacity={opacity * 0.66}
            />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
        <LinearGradient id="washBottom" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0.48" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.95" stopColor="#FFFFFF" stopOpacity={1} />
        </LinearGradient>
      </Defs>
      {welcomeWash.map(([color], index) => (
        <Rect
          key={color}
          width="100%"
          height="100%"
          fill={`url(#welcome${index})`}
        />
      ))}
      <Rect width="100%" height="100%" fill="url(#washBottom)" />
    </Svg>
  );
}

export function ChatAtmosphere({
  welcome,
  visible,
}: {
  welcome: boolean;
  visible: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const drift = useSharedValue(0);
  const reveal = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (!welcome || reducedMotion) return;
    reveal.value = withTiming(1, { duration: 700 });
    drift.value = withRepeat(
      withTiming(1, {
        duration: 6800,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
    return () => cancelAnimation(drift);
  }, [drift, reducedMotion, reveal, welcome]);

  const welcomeMotion = useAnimatedStyle(() => ({
    opacity: reveal.value * (0.87 + drift.value * 0.13),
    transform: [
      { translateX: 23 * drift.value },
      { translateY: 12 * drift.value },
    ],
  }));
  if (!visible || !welcome) return null;

  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      style={[
        styles.topWash,
        { height: Dimensions.get('screen').height * 0.67 },
        welcomeMotion,
      ]}
    >
      <WelcomeWash />
    </Animated.View>
  );
}

export function GeminiSpark({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Defs>
        <LinearGradient id="sparkColor" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#7A78C8" />
          <Stop offset="0.56" stopColor="#986BAC" />
          <Stop offset="1" stopColor="#B75788" />
        </LinearGradient>
      </Defs>
      <Path
        fill="url(#sparkColor)"
        d="M24 1.5C26.4 15.7 32.4 21.6 46.5 24 32.4 26.4 26.4 32.3 24 46.5 21.6 32.3 15.6 26.4 1.5 24 15.6 21.6 21.6 15.7 24 1.5Z"
      />
    </Svg>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const fitLensMark = require('../../../android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png');

export function ConnectionMarks() {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    if (!reducedMotion) {
      progress.value = withTiming(1, { duration: 1650, easing: Easing.linear });
    }
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion]);
  const ribbon = useAnimatedProps(() => ({
    strokeDashoffset: 370 * Math.max(0, 1 - progress.value / 0.69),
    opacity: Math.min(1, progress.value * 12, (1 - progress.value) * 4),
  }));
  const sparkMotion = useAnimatedStyle(() => {
    const arrival = Math.min(1, Math.max(0, (progress.value - 0.32) / 0.4));
    return {
      opacity: arrival,
      transform: [
        { rotate: `${(arrival - 1) * 28}deg` },
        { scale: 0.52 + arrival * 0.48 },
      ],
    };
  });
  return (
    <View
      accessible
      accessibilityLabel="FitLens and Gemini"
      style={styles.marks}
    >
      <Image source={fitLensMark} style={styles.fitLensMark} />
      <Animated.View style={sparkMotion}>
        <GeminiSpark size={49} />
      </Animated.View>
      {!reducedMotion && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 190 110">
            <Defs>
              <LinearGradient id="pairRibbon" x1="0" y1="0" x2="1" y2="0.45">
                <Stop offset="0" stopColor="#70A3F9" />
                <Stop offset="0.53" stopColor="#8879DE" />
                <Stop offset="1" stopColor="#D583AD" />
              </LinearGradient>
            </Defs>
            <AnimatedPath
              animatedProps={ribbon}
              fill="none"
              stroke="url(#pairRibbon)"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeDasharray={[370, 370]}
              d="M81 24C57 5 15 24 18 57C22 91 65 93 83 67C102 41 119 20 144 24C175 28 183 61 165 78C149 94 122 84 122 64"
            />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topWash: {
    position: 'absolute',
    top: -30,
    left: -52,
    right: -52,
  },
  marks: {
    width: 190,
    height: 110,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 29,
  },
  fitLensMark: { width: 52, height: 52 },
});
