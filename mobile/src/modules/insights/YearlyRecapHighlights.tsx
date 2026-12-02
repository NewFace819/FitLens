import React from 'react';
import { Canvas, Path } from '@shopify/react-native-skia';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { insightsRounded, insightsText } from './insights-fonts';
import { keys, ramp, smooth } from './yearly-intro-motion';
import {
  HIGHLIGHTS as H,
  chapterEntryAt,
  chapterExitAt,
  effortProgressAt,
  endingWordProgressAt,
} from './yearly-highlight-motion';
import type { RecapMoment } from './yearly-moments';
import { JOURNAL } from './yearly-journal-motion';

const INK = '#233B32';
const MINT = '#BCEF9D';

type Stage = {
  clock: SharedValue<number>;
  width: number;
  height: number;
  unit: number;
};

const CHAPTERS = [
  {
    first: 'Activity',
    second: 'one',
    start: H.start,
    settle: 741,
    title: H.firstTitle,
    secondLine: H.firstSecondLine,
    badgeIn: H.firstBadge,
    exit: H.firstExit,
    stop: 792,
    side: 1,
    tint: '#315746',
    accent: MINT,
  },
  {
    first: 'Activity',
    second: 'two',
    start: H.secondCard,
    settle: 802,
    title: H.secondTitle,
    secondLine: H.secondSecondLine,
    badgeIn: H.secondBadge,
    exit: H.secondExit,
    stop: 851,
    side: -1,
    tint: '#344660',
    accent: '#BFD5FF',
  },
  {
    first: 'Activity',
    second: 'three',
    start: H.thirdCard,
    settle: 864,
    title: H.thirdTitle,
    secondLine: H.thirdSecondLine,
    badgeIn: H.thirdBadge,
    exit: H.thirdExit,
    stop: H.closingTitle - 1,
    side: 1,
    tint: '#354D3F',
    accent: '#F9D581',
  },
] as const;

type Chapter = (typeof CHAPTERS)[number];

function ChapterCaption({
  stage,
  chapter,
  left,
  top,
  width,
  moment,
}: {
  stage: Stage;
  chapter: Chapter;
  left: number;
  top: number;
  width: number;
  moment?: RecapMoment;
}) {
  const { clock, unit, height } = stage;
  const first = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = chapterEntryAt(frame, chapter.title - 0.5, chapter.title + 4);
    return {
      opacity: enter,
      transform: [{ translateY: unit * 0.085 * (1 - enter) }],
    };
  });
  const second = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = chapterEntryAt(
      frame,
      chapter.secondLine - 0.5,
      chapter.secondLine + 5,
    );
    return {
      opacity: enter,
      transform: [{ translateY: unit * 0.08 * (1 - enter) }],
    };
  });
  const group = useAnimatedStyle(() => {
    const frame = clock.value;
    const exit = chapterExitAt(frame, chapter.exit, chapter.stop);
    return {
      opacity: Number(frame >= chapter.start && frame < chapter.stop),
      transform: [
        {
          translateX:
            chapter.side === 1 && chapter.start === H.thirdCard
              ? -width * 3 * exit
              : 0,
        },
        {
          translateY:
            -height * (chapter.start === H.thirdCard ? 0 : 0.8) * exit,
        },
      ],
    };
  });
  const size = unit * 0.105;
  return (
    <Animated.View style={[styles.caption, { left, top, width }, group]}>
      <View style={styles.textWindow}>
        <Animated.Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.heading, { fontSize: size }, first]}
        >
          {moment?.title.split(' ')[0] ?? chapter.first}
        </Animated.Text>
      </View>
      <View style={styles.textWindow}>
        <Animated.Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[
            styles.heading,
            styles.accentText,
            { fontSize: size },
            second,
          ]}
        >
          {moment ? moment.title.split(' ').slice(1).join(' ') : chapter.second}
        </Animated.Text>
      </View>
    </Animated.View>
  );
}

function MotionTrace({
  clock,
  width,
  height,
  chapter,
}: {
  clock: SharedValue<number>;
  width: number;
  height: number;
  chapter: Chapter;
}) {
  const route = chapter.start === H.start;
  const path = route
    ? `M ${width * 0.08} ${height * 0.84}
       C ${width * 0.2} ${height * 0.79} ${width * 0.04} ${height * 0.6} ${
        width * 0.28
      } ${height * 0.63}
       S ${width * 0.55} ${height * 0.82} ${width * 0.64} ${height * 0.58}
       S ${width * 0.74} ${height * 0.37} ${width * 0.91} ${height * 0.31}`
    : `M ${width * 0.06} ${height * 0.76}
       L ${width * 0.23} ${height * 0.71} ${width * 0.34} ${height * 0.62}
       ${width * 0.48} ${height * 0.65} ${width * 0.64} ${height * 0.48}
       ${width * 0.76} ${height * 0.53} ${width * 0.94} ${height * 0.36}`;
  const progress = useDerivedValue(() =>
    route
      ? smooth(ramp(clock.value, H.routeStart, H.routeFinish))
      : smooth(ramp(clock.value, H.trailReveal, H.trailLift)),
  );
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Path
        path={path}
        color="#182E27"
        style="stroke"
        strokeWidth={5}
        strokeCap="round"
        strokeJoin="round"
        end={progress}
      />
      <Path
        path={path}
        color={chapter.accent}
        style="stroke"
        strokeWidth={2.5}
        strokeCap="round"
        strokeJoin="round"
        end={progress}
      />
    </Canvas>
  );
}

function EffortMeter({
  clock,
  width,
}: {
  clock: SharedValue<number>;
  width: number;
}) {
  const fill = useAnimatedStyle(() => ({
    width: width * effortProgressAt(clock.value),
  }));
  const slide = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, H.secondBadge, H.secondTitle + 4),
  }));
  return (
    <Animated.View style={[styles.meter, { width }, slide]}>
      <Animated.View style={[styles.meterFill, fill]} />
      <View style={styles.ticks}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={styles.tick} />
        ))}
      </View>
    </Animated.View>
  );
}

function HighlightChapter({
  stage,
  chapter,
  moment,
}: {
  stage: Stage;
  chapter: Chapter;
  moment?: RecapMoment;
}) {
  const { clock, height, width, unit } = stage;
  const portrait = height > width;
  const opening = chapter.start === H.start;
  const third = chapter.start === H.thirdCard;
  const cardWidth = Math.min(width * (portrait ? 0.72 : 0.4), height * 0.75);
  const cardHeight = Math.min(
    height * (portrait ? 0.38 : 0.64),
    cardWidth * 1.18,
  );
  const cardLeft = portrait
    ? (width - cardWidth) / 2
    : width * (chapter.side === 1 ? 0.52 : 0.08);
  const cardTop = height * (portrait ? 0.415 : 0.19);
  const pose = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = chapterEntryAt(frame, chapter.start, chapter.settle);
    const exit = chapterExitAt(frame, chapter.exit, chapter.stop);
    return {
      opacity: Number(frame >= chapter.start && frame < chapter.stop),
      transform: [
        {
          translateX:
            (opening ? -width * 0.12 : width * chapter.side * 0.94) *
              (1 - enter) -
            (third ? width * 1.24 * exit : 0),
        },
        {
          translateY:
            (opening ? height * (portrait ? 0.6 : 0.84) : height * 0.12) *
              (1 - enter) -
            (third ? 0 : height * 0.86 * exit),
        },
        { rotate: `${chapter.side * (4 + 9 * (1 - enter))}deg` },
        { scale: opening ? 1.14 - 0.14 * enter : 0.93 + 0.07 * enter },
      ],
    };
  });
  const introductoryTitle = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = chapterEntryAt(frame, H.introTitle - 0.5, 742);
    return {
      opacity: enter * (1 - ramp(frame, H.firstBadge, H.firstTitle)),
      transform: [
        { translateX: -unit * 0.33 * (1 - enter) },
        { translateY: -unit * 0.13 * ramp(frame, H.firstBadge, H.firstTitle) },
      ],
    };
  });
  const marker = useAnimatedStyle(() => {
    const frame = clock.value;
    const appear = chapterEntryAt(
      frame,
      chapter.badgeIn - 0.5,
      chapter.badgeIn + 5,
    );
    const glide = third ? ramp(frame, H.thirdBadge, 870) : 1;
    return {
      opacity: appear,
      transform: [
        { translateX: -cardWidth * 0.49 * (1 - glide) },
        { translateY: unit * 0.09 * (1 - appear) },
        { scale: appear },
      ],
    };
  });
  const shade = useAnimatedStyle(() => ({
    opacity: third
      ? keys(
          clock.value,
          [855, 866, 875, 879, 884, 895, 903],
          [0.15, 0.5, 0.48, 0.13, 0.14, 0.31, 0.14],
        )
      : 0.2,
  }));
  const captionLeft = portrait
    ? width * 0.1
    : width * (chapter.side === 1 ? 0.08 : 0.55);
  const captionTop = height * (portrait ? 0.23 : 0.37);
  return (
    <>
      <Animated.View
        style={[
          styles.card,
          {
            left: cardLeft,
            top: cardTop,
            width: cardWidth,
            height: cardHeight,
            backgroundColor: chapter.tint,
          },
          pose,
        ]}
      >
        {moment?.photo && (
          <Image
            source={moment.photo}
            style={StyleSheet.absoluteFill}
            fadeDuration={0}
            resizeMode="cover"
          />
        )}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: chapter.tint },
            shade,
          ]}
        />
        {(opening || third) && (
          <MotionTrace
            clock={clock}
            width={cardWidth}
            height={cardHeight}
            chapter={chapter}
          />
        )}
        {!opening && !third && (
          <EffortMeter clock={clock} width={cardWidth - 28} />
        )}
        <Animated.View
          style={[styles.badge, { backgroundColor: chapter.accent }, marker]}
        >
          <View style={styles.badgeDot} />
          <Text allowFontScaling={false} style={styles.badgeText}>
            {moment?.date.slice(5).replace('-', '/') ?? 'Activity'}
          </Text>
        </Animated.View>
      </Animated.View>
      {opening && (
        <Animated.Text
          allowFontScaling={false}
          numberOfLines={2}
          style={[
            styles.caption,
            styles.heading,
            {
              left: captionLeft,
              top: captionTop,
              width: portrait ? width * 0.8 : width * 0.4,
              fontSize: unit * 0.1,
            },
            introductoryTitle,
          ]}
        >
          Activity highlights
        </Animated.Text>
      )}
      <ChapterCaption
        stage={stage}
        chapter={chapter}
        left={captionLeft}
        top={captionTop}
        width={width * (portrait ? 0.8 : 0.39)}
        moment={moment}
      />
    </>
  );
}

function EndingWord({
  clock,
  word,
  index,
  size,
}: {
  clock: SharedValue<number>;
  word: string;
  index: number;
  size: number;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: size * 1.3 * (1 - endingWordProgressAt(clock.value, index)),
      },
    ],
  }));
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[styles.heading, { fontSize: size }, style]}
    >
      {word}
    </Animated.Text>
  );
}

function EndingLetter({
  clock,
  letter,
  index,
  size,
}: {
  clock: SharedValue<number>;
  letter: string;
  index: number;
  size: number;
}) {
  const style = useAnimatedStyle(() => {
    const frame = clock.value;
    const start = H.closingAccent - 0.5 + index * 0.69;
    const enter = ramp(frame, start, start + 2.8);
    return {
      opacity: enter,
      color: interpolateColor(index / 13, [0, 1], ['#3B8270', '#A35360']),
      transform: [{ translateY: size * (0.6 + index * 0.03) * (1 - enter) }],
    };
  });
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[styles.heading, styles.accentText, { fontSize: size }, style]}
    >
      {letter}
    </Animated.Text>
  );
}

function ChapterEnding({ clock, unit, height }: Stage) {
  const size = unit * 0.066;
  const outgoing = useAnimatedStyle(() => ({
    opacity: Number(
      clock.value >= H.closingTitle && clock.value < H.closingCut,
    ),
    transform: [
      { scale: keys(clock.value, [H.closingExit, 946, 947], [1, 0.93, 0.62]) },
    ],
  }));
  const incoming = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= H.closingCut && clock.value < JOURNAL.panelIn),
  }));
  const lead = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          unit *
          keys(clock.value, [948, 949, 950, 952], [-0.48, -0.13, -0.02, 0]),
      },
      { scale: keys(clock.value, [948, 950, 952], [1.34, 1.08, 1]) },
    ],
  }));
  return (
    <View style={[styles.ending, { top: height * 0.45 }]}>
      <Animated.View
        style={[
          styles.endingRow,
          styles.textWindow,
          { gap: size * 0.23 },
          outgoing,
        ]}
      >
        {['More', 'from', 'this', 'year'].map((word, index) => (
          <EndingWord
            key={word}
            clock={clock}
            word={word}
            index={index}
            size={size}
          />
        ))}
      </Animated.View>
      <Animated.View
        style={[
          styles.endingRow,
          styles.accentRow,
          { gap: size * 0.23 },
          incoming,
        ]}
      >
        <Animated.Text
          allowFontScaling={false}
          style={[styles.heading, { fontSize: size }, lead]}
        >
          Your
        </Animated.Text>
        <View style={styles.endingRow}>
          {Array.from('training notes').map((letter, index) => (
            <EndingLetter
              key={index}
              clock={clock}
              letter={letter}
              index={index}
              size={size}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

export function YearlyRecapHighlights({
  stage,
  moments,
}: {
  stage: Stage;
  moments: RecapMoment[];
}) {
  const photos = React.useMemo(
    () => moments.filter(moment => moment.photo),
    [moments],
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {CHAPTERS.map((chapter, index) => (
        <HighlightChapter
          key={chapter.start}
          stage={stage}
          chapter={chapter}
          moment={photos[index]}
        />
      ))}
      <ChapterEnding {...stage} />
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { position: 'absolute' },
  textWindow: { overflow: 'hidden' },
  heading: {
    ...insightsRounded('semibold'),
    color: INK,
    includeFontPadding: false,
  },
  accentText: { color: '#377657' },
  card: { position: 'absolute', borderRadius: 28, overflow: 'hidden' },
  badge: {
    position: 'absolute',
    right: 14,
    top: 14,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  badgeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: INK },
  badgeText: {
    ...insightsText('semibold'),
    color: INK,
    fontSize: 11,
    includeFontPadding: false,
  },
  meter: {
    position: 'absolute',
    left: 14,
    bottom: 20,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#223549',
    overflow: 'hidden',
  },
  meterFill: { height: '100%', backgroundColor: '#BFD5FF' },
  ticks: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
  },
  tick: { height: '100%', width: 1, backgroundColor: '#344660' },
  ending: { position: 'absolute', left: 0, right: 0 },
  endingRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  accentRow: { position: 'absolute', left: 0, right: 0 },
});
