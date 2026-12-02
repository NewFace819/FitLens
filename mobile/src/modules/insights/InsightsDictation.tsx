import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  DeviceEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

const dictation =
  Platform.OS === 'android'
    ? (NativeModules.InsightsDictation as
        | {
            isAvailable(): Promise<boolean>;
            listen(): Promise<string | null>;
            stop(): void;
            cancel(): void;
          }
        | undefined)
    : undefined;

function VoiceBar({
  amplitude,
  level,
}: {
  amplitude: number;
  level: SharedValue<number>;
}) {
  const motion = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 + level.value * amplitude }],
  }));
  return <Animated.View style={[styles.bar, motion]} />;
}

export function InsightsDictation({
  onText,
}: {
  onText: (text: string) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [listening, setListening] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const mounted = useRef(false);
  const working = useRef(false);
  const level = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    mounted.current = true;
    dictation
      ?.isAvailable()
      .then(result => {
        if (mounted.current) setAvailable(result);
      })
      .catch(() => {});
    return () => {
      mounted.current = false;
      if (working.current) dictation?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!listening || finishing || reducedMotion) {
      level.value = 0;
      return;
    }
    const subscription = DeviceEventEmitter.addListener(
      'insightsDictationLevel',
      (decibels: number) => {
        level.value = withTiming(
          Math.max(0, Math.min(1, (decibels - 1) / 10)),
          { duration: 100 },
        );
      },
    );
    return () => subscription.remove();
  }, [finishing, level, listening, reducedMotion]);

  async function press() {
    if (!dictation || finishing) return;
    if (listening) {
      setFinishing(true);
      dictation.stop();
      return;
    }
    if (working.current) return;
    working.current = true;
    try {
      const permission = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
      if (!mounted.current || permission !== PermissionsAndroid.RESULTS.GRANTED)
        return;
      setListening(true);
      const text = await dictation.listen();
      if (text?.trim() && mounted.current) onText(text.trim());
    } catch {
      if (mounted.current) {
        Alert.alert(
          'Voice typing unavailable',
          'Check that your speech language is available on this device.',
        );
      }
    } finally {
      working.current = false;
      if (mounted.current) {
        setListening(false);
        setFinishing(false);
      }
    }
  }

  if (!available) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={listening ? 'Finish voice typing' : 'Type by voice'}
      accessibilityState={{ disabled: finishing, busy: finishing }}
      disabled={finishing}
      onPress={press}
      style={styles.button}
    >
      {listening ? (
        [1.6, 3.4, 2.4, 1.2].map(amplitude => (
          <VoiceBar key={amplitude} amplitude={amplitude} level={level} />
        ))
      ) : (
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path
            d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-6-4v1a6 6 0 0 0 12 0v-1m-6 7v3"
            stroke="#42474E"
            strokeWidth={1.7}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  bar: { width: 3, height: 4, borderRadius: 2, backgroundColor: '#746BC3' },
});
