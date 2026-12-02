import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Canvas,
  Image,
  useImage,
  type SkImage,
} from '@shopify/react-native-skia';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { InsightsVectorWaitingIcon } from './InsightsVectorWaitingIcon';

const SIZE = 28;
const COLUMNS = 20;
const FRAMES = 400;
const FPS = 60;
const SHRINK_MS = 167;
// The icon from main (7), isolated on transparent tiles at the source's frame rate.
const sprite = require('./assets/chat/waiting-morph.webp');

export type ReplyIndicatorMode = 'frames' | 'vector' | 'compare';

export function useReplyIndicatorImage() {
  return useImage(sprite);
}

export function InsightsReplyIndicator({
  image,
  complete,
  mode,
}: {
  image: SkImage | null;
  complete: boolean;
  mode: ReplyIndicatorMode;
}) {
  const reducedMotion = useReducedMotion();
  const frame = useSharedValue(0);
  const shrink = useSharedValue(complete ? 1 : 0);

  useEffect(() => {
    if (reducedMotion || (!image && mode !== 'vector')) return;
    frame.value = withRepeat(
      withTiming(FRAMES - 1, {
        duration: ((FRAMES - 1) * 1000) / FPS,
        easing: Easing.linear,
      }),
      -1,
      true,
    );
    return () => cancelAnimation(frame);
  }, [frame, image, mode, reducedMotion]);

  useEffect(() => {
    if (complete) {
      shrink.value = withTiming(1, {
        duration: SHRINK_MS,
        easing: Easing.linear,
      });
    }
    return () => cancelAnimation(shrink);
  }, [complete, shrink]);

  const x = useDerivedValue(() => -(Math.floor(frame.value) % COLUMNS) * SIZE);
  const y = useDerivedValue(() => -Math.floor(frame.value / COLUMNS) * SIZE);
  const motion = useAnimatedStyle(() => ({
    opacity: interpolate(shrink.value, [0, 0.55, 1], [1, 1, 0]),
    transform: [
      {
        scale: interpolate(
          shrink.value,
          [0, 0.18, 0.3, 0.48, 0.66, 0.84, 1],
          [1, 1, 0.92, 0.76, 0.51, 0.24, 0],
        ),
      },
    ],
  }));

  return (
    <View
      pointerEvents="none"
      accessible={!complete}
      accessibilityRole="progressbar"
      accessibilityLabel={complete ? undefined : 'Thinking…'}
      accessibilityLiveRegion="polite"
      style={[styles.row, complete && styles.overReply]}
    >
      {mode !== 'vector' && (
        <View style={styles.sample}>
          <Animated.View style={[styles.icon, motion]}>
            {image && (
              <Canvas style={styles.icon} accessible={false}>
                <Image
                  image={image}
                  x={x}
                  y={y}
                  width={COLUMNS * SIZE}
                  height={Math.ceil(FRAMES / COLUMNS) * SIZE}
                  fit="fill"
                />
              </Canvas>
            )}
          </Animated.View>
          {mode === 'compare' && (
            <Text style={[styles.label, complete && styles.hidden]}>
              Frames
            </Text>
          )}
        </View>
      )}
      {mode !== 'frames' && (
        <View style={styles.sample}>
          <Animated.View style={[styles.icon, motion]}>
            <InsightsVectorWaitingIcon frame={frame} size={SIZE} />
          </Animated.View>
          {mode === 'compare' && (
            <Text style={[styles.label, complete && styles.hidden]}>
              Vector
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: SIZE, height: SIZE },
  row: { flexDirection: 'row', gap: 18 },
  sample: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  label: { color: '#626D65', fontSize: 12 },
  hidden: { opacity: 0 },
  overReply: { position: 'absolute', top: 0, left: 0 },
});
