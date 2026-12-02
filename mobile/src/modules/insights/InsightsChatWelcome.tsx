import React, { type PropsWithChildren, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { insightsText } from './insights-fonts';

const greetingColors = ['#6572B7', '#7970BA', '#8D68A4', '#A35588'];

function GreetingLetter({
  letter,
  index,
  count,
  progress,
}: {
  letter: string;
  index: number;
  count: number;
  progress: SharedValue<number>;
}) {
  const position = index / Math.max(count - 1, 1);
  const motion = useAnimatedStyle(() => {
    const rise = Math.min(
      1,
      Math.max(0, (progress.value - position * 0.6) / 0.4),
    );
    return {
      opacity: rise,
      transform: [{ translateY: (1 - rise) ** 2 * (7 + position * 13) }],
    };
  });
  const color =
    greetingColors[Math.round(position * (greetingColors.length - 1))];
  return (
    <Animated.Text style={[styles.name, { color }, motion]}>
      {letter}
    </Animated.Text>
  );
}

export function InsightsChatWelcome({
  greeting,
  givenName,
  children,
}: PropsWithChildren<{ greeting: string; givenName?: string }>) {
  const reducedMotion = useReducedMotion();
  const name = givenName ? `Hi ${givenName}` : '';
  const letters = Array.from(name.normalize('NFC'));
  const nameProgress = useSharedValue(reducedMotion ? 1 : 0);
  const questionProgress = useSharedValue(reducedMotion ? 1 : 0);
  const promptsProgress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    const easing = Easing.out(Easing.cubic);
    nameProgress.value = withDelay(
      140,
      withTiming(1, { duration: 540, easing: Easing.linear }),
    );
    questionProgress.value = withDelay(
      name ? 360 : 140,
      withTiming(1, { duration: 500, easing }),
    );
    promptsProgress.value = withDelay(
      name ? 540 : 340,
      withTiming(1, { duration: 400, easing }),
    );
  }, [name, nameProgress, promptsProgress, questionProgress, reducedMotion]);

  const questionMotion = useAnimatedStyle(() => ({
    opacity: questionProgress.value,
    transform: [{ translateY: 12 * (1 - questionProgress.value) }],
  }));
  const promptsMotion = useAnimatedStyle(() => ({
    opacity: promptsProgress.value,
    transform: [{ translateY: 7 * (1 - promptsProgress.value) }],
  }));

  return (
    <View style={styles.welcome}>
      {!!name && (
        <View accessible accessibilityLabel={name} style={styles.nameRow}>
          {reducedMotion || letters.length > 21 ? (
            <Text style={styles.name}>{name}</Text>
          ) : (
            <View
              importantForAccessibility="no-hide-descendants"
              style={styles.letters}
            >
              {letters.map((letter, index) => (
                <GreetingLetter
                  key={index}
                  letter={letter}
                  index={index}
                  count={letters.length}
                  progress={nameProgress}
                />
              ))}
            </View>
          )}
        </View>
      )}
      <Animated.Text
        accessibilityRole="header"
        style={[styles.title, questionMotion]}
      >
        {greeting}
      </Animated.Text>
      <Animated.View style={promptsMotion}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  welcome: { alignItems: 'flex-start', paddingBottom: 44 },
  nameRow: { marginBottom: 4 },
  letters: { flexDirection: 'row', flexWrap: 'wrap' },
  name: {
    ...insightsText('semibold'),
    color: '#7970BA',
    fontSize: 32,
    lineHeight: 39,
  },
  title: {
    ...insightsText('semibold'),
    color: '#202124',
    fontSize: 34,
    lineHeight: 41,
    marginBottom: 16,
  },
});
