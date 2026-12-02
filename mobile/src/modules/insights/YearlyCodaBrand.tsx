import React from 'react';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, {
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  Path,
  SvgXml,
} from 'react-native-svg';
import { happy } from '../home/prototypeAssets';
import { insightsRounded } from './insights-fonts';
import type { JournalStage } from './YearlyRecapJournal';
import { CODA as C, codaBadgeFill } from './yearly-coda-motion';
import { keys, ramp } from './yearly-intro-motion';
import { CONFETTI_END, CONFETTI_START, RecapConfetti } from './YearlyRecapIntroEffects';
import { YearlyRecapScene } from './YearlyRecapScene';

// The same outlines draw the digits and clip the photos on Android.
const DIGITS = [
  'M21 0C35 0 41 11 41 30S35 60 21 60 1 49 1 30 7 0 21 0Z M21 13C15 13 14 20 14 30S15 47 21 47 28 40 28 30 27 13 21 13Z',
  'M9 11 22 1H34V59H21V17L9 24Z',
  'M3 16C4 6 12 0 23 0 34 0 41 7 41 17 41 28 31 36 19 47H41V59H2V48L22 27C27 22 28 20 28 17 28 13 26 11 22 11 18 11 15 14 14 19Z',
  'M4 9C8 3 16 0 24 0 35 0 40 7 40 15 40 21 36 25 31 28 37 31 41 35 41 42 41 53 33 60 22 60 13 60 5 56 1 50L9 42C12 46 16 48 21 48 26 48 28 45 28 42 28 37 25 35 18 35H13V24H18C24 24 27 21 27 17 27 14 25 12 21 12 17 12 13 14 10 17Z',
  'M24 1H37V37H42V48H37V59H25V48H1V38Z M25 20 13 37H25Z',
  'M6 1H39V13H17L16 23C19 22 22 21 25 21 35 21 41 28 41 40 41 52 33 60 21 60 12 60 6 57 1 51L9 42C12 46 16 48 21 48 26 48 28 44 28 40 28 35 25 32 20 32 16 32 13 33 10 35L3 31Z',
  'M38 11 31 20C28 15 25 12 21 12 15 12 12 18 12 26 15 22 20 20 24 20 35 20 41 28 41 39 41 52 33 60 21 60 8 60 1 49 1 32 1 15 8 0 21 0 29 0 35 4 38 11Z M14 39C14 45 17 48 21 48 26 48 29 44 29 39S26 31 21 31 14 34 14 39Z',
  'M2 1H41V11L21 59H7L27 13H2Z',
  'M21 0C33 0 40 7 40 16 40 22 37 26 32 29 38 32 41 37 41 43 41 54 33 60 21 60 8 60 1 54 1 43 1 37 4 32 10 29 5 26 2 22 2 16 2 7 9 0 21 0Z M21 11C16 11 14 14 14 18S17 24 21 24 28 22 28 18 26 11 21 11Z M21 35C16 35 13 38 13 42 13 47 16 49 21 49S29 47 29 42C29 38 26 35 21 35Z',
  'M4 49 11 41C14 46 17 48 21 48 27 48 30 42 30 34 27 38 22 40 18 40 7 40 1 32 1 21 1 8 9 0 21 0 34 0 41 11 41 28 41 45 34 60 21 60 13 60 7 56 4 49Z M28 21C28 15 25 12 21 12 16 12 13 16 13 21S16 29 21 29 28 26 28 21Z',
];

function BadgeDigits({
  stage,
  year,
  size,
  photos,
}: {
  stage: JournalStage;
  year: number;
  size: number;
  photos: ImageSourcePropType[];
}) {
  const { clock } = stage;
  const outlines = Array.from(
    String(year).padStart(2, '0').slice(-2),
    digit => DIGITS[Number(digit)],
  );
  const motion = useAnimatedStyle(() => ({
    opacity: 1 - ramp(clock.value, 1915, C.markAlone),
    transform: [
      {
        scale: keys(
          clock.value,
          [1801, 1808, 1813, 1824, 1915, C.markAlone],
          [0.46, 1.11, 1.02, 1, 1, 0.66],
        ),
      },
    ],
  }));
  const photoFill = useAnimatedStyle(() => ({
    opacity: codaBadgeFill(clock.value),
  }));
  return (
    <Animated.View
      style={[
        styles.digits,
        { height: size, width: size * 1.15, left: size * 1.03 },
        motion,
      ]}
    >
      <Svg width="100%" height="100%" viewBox="0 0 90 76">
        {outlines.map((outline, index) => (
          <Path
            key={index}
            d={outline}
            fillRule="evenodd"
            fill="#202926"
            transform={`translate(${index * 44 + 2} 8)`}
          />
        ))}
      </Svg>
      {!!photos.length && (
        <Animated.View style={[StyleSheet.absoluteFill, photoFill]}>
          <Svg width="100%" height="100%" viewBox="0 0 90 76">
            {outlines.map((outline, index) => (
              <G key={index} transform={`translate(${index * 44 + 2} 8)`}>
                <Defs>
                  <ClipPath id={`recap-digit-${index}`}>
                    <Path d={outline} clipRule="evenodd" />
                  </ClipPath>
                </Defs>
                <SvgImage
                  href={photos[index] ?? photos[0]}
                  width={42}
                  height={60}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#recap-digit-${index})`}
                />
              </G>
            ))}
          </Svg>
        </Animated.View>
      )}
    </Animated.View>
  );
}

export function CodaBrand({
  stage,
  year,
  photos,
}: {
  stage: JournalStage;
  year: number;
  photos: ImageSourcePropType[];
}) {
  const { clock, width, unit, height } = stage;
  const size = Math.min(unit * 0.175, height * 0.18);
  const badge = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, C.badge - 0.5, 1802),
    transform: [
      {
        translateX: keys(
          clock.value,
          [C.badge, 1801, 1805, 1814],
          [width * 0.87, width * 0.41, -size * 0.11, 0],
        ),
      },
    ],
  }));
  const mark = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          size *
          keys(
            clock.value,
            [1915, C.markAlone, 1930, C.wordmarkSettle],
            [0, 0.56, 0.49, -0.36],
          ),
      },
      {
        rotate: `${keys(
          clock.value,
          [C.badge, 1806, 1822, 1915, 1920, 1929, C.wordmarkSettle],
          [-48, 10, 0, 0, 155, 355, 360],
        )}deg`,
      },
      {
        scale: keys(
          clock.value,
          [C.badge, 1808, 1820, 1922, C.wordmarkSettle],
          [0.82, 1.13, 1, 0.94, 1],
        ),
      },
    ],
  }));
  const word = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, C.wordmark - 0.5, C.wordmarkSettle),
    transform: [
      {
        translateX:
          size * keys(clock.value, [C.wordmark, C.wordmarkSettle], [0.28, 0]),
      },
    ],
  }));
  return (
    <View style={styles.center} pointerEvents="none">
      <YearlyRecapScene clock={clock} start={C.confetti} end={C.confetti + CONFETTI_END - CONFETTI_START} prepareFrames={10}>
        <RecapConfetti clock={clock} unit={unit} width={width} height={height} start={C.confetti} />
      </YearlyRecapScene>
      <Animated.View style={[{ width: size * 2.1, height: size }, badge]}>
        <Animated.View style={[{ width: size, height: size }, mark]}>
          <SvgXml xml={happy} width={size} height={size} />
        </Animated.View>
        <BadgeDigits stage={stage} year={year} size={size} photos={photos} />
        <Animated.Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[
            styles.wordmark,
            { left: size * 0.62, width: size * 2.5, fontSize: size * 0.54 },
            word,
          ]}
        >
          FitLens
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digits: { position: 'absolute', top: 0 },
  wordmark: {
    position: 'absolute',
    top: '21%',
    ...insightsRounded('semibold'),
    color: '#202926',
    includeFontPadding: false,
  },
});
