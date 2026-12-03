import React, { memo, useRef, useState } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const windowStep = 4;
const windowPadding = 8;

function useWheelDimensions() {
  const { fontScale } = useWindowDimensions();
  const row = 32 * Math.max(1, Math.min(fontScale, 1.7));
  return { row, height: row * 6 };
}

const WheelLabel = memo(function WheelLabel({
  index,
  offset,
  row,
  label,
  textStyle,
  reduceMotion,
}: {
  index: number;
  offset: SharedValue<number>;
  row: number;
  label: string;
  textStyle: StyleProp<TextStyle>;
  reduceMotion: boolean;
}) {
  const position = useDerivedValue(() =>
    Math.max(-3.1, Math.min(3.1, index - offset.value / row)),
  );
  const depth = useAnimatedStyle(() => {
    const distance = position.value;
    const radius = Math.abs(distance);
    return {
      opacity: interpolate(
        radius,
        [0, 1, 2, 3.1],
        [1, 0.53, 0.25, 0.06],
        Extrapolation.CLAMP,
      ),
      transform: reduceMotion
        ? []
        : [
            { perspective: 290 },
            {
              rotateX: `${interpolate(
                distance,
                [-3, 3],
                [49, -49],
                Extrapolation.CLAMP,
              )}deg`,
            },
            {
              scale: interpolate(
                radius,
                [0, 3],
                [1, 0.86],
                Extrapolation.CLAMP,
              ),
            },
          ],
    };
  });
  return (
    <Animated.Text
      numberOfLines={1}
      maxFontSizeMultiplier={1.7}
      style={[styles.text, textStyle, depth]}
    >
      {label}
    </Animated.Text>
  );
});

export function WheelTray({ children }: { children: React.ReactNode }) {
  const { row, height } = useWheelDimensions();
  return (
    <View style={[styles.tray, { height }]}>
      <View
        pointerEvents="none"
        style={[styles.lens, { height: row, top: (height - row) / 2 }]}
      />
      {children}
    </View>
  );
}

export function ActivityWheel({
  value,
  count,
  display,
  label,
  onChange,
  textStyle,
  viewport,
  testID,
}: {
  value: number;
  count: number;
  display: (index: number) => string;
  label: string;
  onChange: (index: number) => void;
  textStyle: StyleProp<TextStyle>;
  viewport?: { row: number; height: number };
  testID?: string;
}) {
  const defaults = useWheelDimensions();
  const { row, height } = viewport ?? defaults;
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const initial = useRef({ x: 0, y: value * row }).current;
  const committed = useRef(value);
  const offset = useSharedValue(initial.y);
  const reduceMotion = useReducedMotion();
  const [windowIndex, setWindowIndex] = useState(
    () => Math.floor(value / windowStep) * windowStep,
  );
  const fixedWindow = count <= windowPadding;
  // Keep the full native scroll range and mount only the nearby animated labels.
  useAnimatedReaction(
    () => Math.floor(offset.value / (row * windowStep)) * windowStep,
    (next, previous) => {
      if (!fixedWindow && next !== previous) scheduleOnRN(setWindowIndex, next);
    },
  );
  const first = fixedWindow ? 0 : Math.max(0, windowIndex - windowPadding);
  const end = fixedWindow
    ? count
    : Math.min(count, windowIndex + windowStep + windowPadding);
  const onScroll = useAnimatedScrollHandler(event => {
    offset.value = event.contentOffset.y;
  });

  function select(index: number) {
    const next = Math.min(count - 1, Math.max(0, index));
    if (next !== committed.current) {
      committed.current = next;
      onChange(next);
    }
  }
  function step(index: number) {
    const next = Math.min(count - 1, Math.max(0, index));
    list.current?.scrollTo({ y: next * row, animated: !reduceMotion });
    select(next);
  }

  return (
    <View
      testID={testID}
      style={[styles.column, { height }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: display(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event =>
        step(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))
      }
    >
      <Animated.ScrollView
        ref={list}
        testID={testID ? `${testID}-scroll` : undefined}
        style={{ height }}
        contentOffset={initial}
        snapToInterval={row}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={event =>
          select(Math.round(event.nativeEvent.contentOffset.y / row))
        }
      >
        <View style={{ height: (count - 1) * row + height }}>
          {Array.from({ length: end - first }, (_, localIndex) => {
            const index = first + localIndex;
            return (
              <Pressable
                key={index}
                testID={testID ? `${testID}-${index}` : undefined}
                accessible={false}
                onPress={() => step(index)}
                style={[
                  styles.row,
                  { height: row, top: (height - row) / 2 + index * row },
                ]}
              >
                <WheelLabel
                  index={index}
                  offset={offset}
                  row={row}
                  label={display(index)}
                  textStyle={textStyle}
                  reduceMotion={reduceMotion}
                />
              </Pressable>
            );
          })}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tray: { position: 'relative', flexDirection: 'row', marginHorizontal: 14 },
  lens: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: 12,
    borderTopColor: '#F6F9FF',
    borderBottomColor: '#AFBEDA',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    backgroundColor: '#CCD9F0',
    boxShadow: '0 2px 4px #28333114',
  },
  column: { flex: 1, minWidth: 0 },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: { textAlign: 'center', includeFontPadding: false },
});
