import React from 'react';
import { YearlyRecapScene } from './YearlyRecapScene';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Defs, LinearGradient, Stop, SvgXml, Text as SvgText } from 'react-native-svg';
import type { SkImage } from '@shopify/react-native-skia';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { happy } from '../home/prototypeAssets';
import { insightsRounded, insightsText } from './insights-fonts';
import { RecapPhotoWall } from './RecapPhotoWall';
import { YearlyRecapPaper } from './YearlyRecapPaper';
import { easeOut, keys, ramp, smooth } from './yearly-intro-motion';
import {
  activityCountAt,
  aperturePosition,
  habitCardAngles,
  openingLayout,
  recallExit,
  wallPresence,
  OPENING,
  STORY,
  WALL_FRAMES,
} from './yearly-story-motion';

import { getPhotoSourceKey } from './squircle-geometry';
import type { RecapMoment, summarizeOpening } from './yearly-moments';

type OpeningStats = ReturnType<typeof summarizeOpening>;

const BLUE = '#4285E8';
const INK = '#202124';
const CHART_BLUE = '#335F88';
type Clock = SharedValue<number>;
type Stage = { clock: Clock; width: number; height: number; unit: number };
type Frames = { photos: ImageSourcePropType[] };

// Positions are measured from the center in fractions of the visible stage.
const MEMORY_CARDS = [
  {
    photo: 62,
    x: 0.06,
    y: -0.235,
    size: 0.128,
    tilt: 13,
    turn: -38,
    depth: 0.71,
    blur: 3,
  },
  {
    photo: 64,
    x: -0.32,
    y: -0.28,
    size: 0.235,
    tilt: -7,
    turn: 67,
    depth: 0.9,
    blur: 0,
  },
  {
    photo: 10,
    x: -0.058,
    y: 0.33,
    size: 0.212,
    tilt: -5,
    turn: -40,
    depth: 1.04,
    blur: 0,
  },
  {
    photo: 36,
    x: 0.403,
    y: 0.036,
    size: 0.384,
    tilt: 16,
    turn: 67,
    depth: 1.27,
    blur: 0,
  },
  {
    photo: 11,
    x: -0.57,
    y: 0.295,
    size: 0.52,
    tilt: 9,
    turn: -25,
    depth: 1.53,
    blur: 4,
  },
] as const;

function MemoryCard({
  stage,
  source,
  card,
}: {
  stage: Stage;
  source: ImageSourcePropType;
  card: (typeof MEMORY_CARDS)[number];
}) {
  const { clock, width, height, unit } = stage;
  const side = card.size * unit;
  const foreground = card.depth > 1.4;
  const verticalSpace = Math.min(height, unit * 1.17);
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const arrive = keys(
      frame,
      [252, 253, 254, 256, 259],
      [0.14, 0.3, 0.49, 0.81, 1],
    );
    const settle = smooth(ramp(frame, 259, 275));
    const exit = recallExit(frame);
    const sweep = foreground
      ? keys(
          frame,
          [275, 278, 282, 285, 288, 292],
          [0, 0.11, 0.32, 0.55, 0.86, 1.08],
        )
      : 0;
    const lift = foreground
      ? keys(frame, [275, 279, 283, 287, 290], [0, 0.055, 0.12, 0.05, -0.045])
      : 0;
    const scale = arrive * (1 + settle * 0.055 * card.depth) + sweep * 1.43;
    const x = card.x * arrive * width + width * (exit * card.depth + sweep);
    const y = (card.y * arrive - lift) * verticalSpace;
    return {
      opacity:
        ramp(frame, STORY.photoEntry - 0.25, 254) *
        (frame < STORY.memoryEnd ? 1 : 0),
      transform: [
        { translateX: x },
        { translateY: y },
        { perspective: 650 },
        {
          rotateY:
            card.turn * (1 - arrive) +
            (card.blur === 3 ? exit * 86 : exit * 11) +
            'deg',
        },
        { rotate: card.tilt * (1.43 - arrive * 0.43) + settle * 2 + 'deg' },
        { scale },
      ],
    };
  });
  return (
    <Animated.View style={[styles.card, centered(width, height, side), motion]}>
      <Image
        source={source}
        style={styles.photo}
        blurRadius={card.blur}
        fadeDuration={0}
      />
    </Animated.View>
  );
}

function Memories({ stage, photos }: { stage: Stage } & Frames) {
  const { clock, width, unit } = stage;
  const motion = useAnimatedStyle(() => ({
    opacity:
      ramp(clock.value, STORY.photoCopy - 0.35, 257) *
      (clock.value < STORY.memoryEnd ? 1 : 0),
    transform: [
      { translateX: recallExit(clock.value) * width },
      {
        scale: keys(
          clock.value,
          [255, 256, 257, 258, 261, 276],
          [0.52, 0.7, 0.84, 0.94, 1, 1.04],
        ),
      },
    ],
  }));
  return (
    <>
      {photos.length > 0 &&
        MEMORY_CARDS.slice(0, 4).map(card => (
          <MemoryCard
            key={card.photo}
            stage={stage}
            card={card}
            source={photos[card.photo % photos.length]}
          />
        ))}
      <Animated.View style={[styles.center, motion]}>
        <Copy size={unit * 0.071}>
          The places <Text style={styles.blue}>you went.</Text>
        </Copy>
      </Animated.View>
      {photos.length > 0 && (
        <MemoryCard
          stage={stage}
          card={MEMORY_CARDS[4]}
          source={photos[MEMORY_CARDS[4].photo % photos.length]}
        />
      )}
    </>
  );
}

const BIRTH_CARDS = [
  [6, 332, 0.057, -0.35, 0.12],
  [17, 335, 0.25, 0.27, 0.2],
  [30, 336, -0.085, 0.32, 0.166],
  [44, 338, -0.366, 0.37, 0.235],
  [69, 340, 0.32, -0.31, 0.255],
  [24, 341, -0.408, 0.02, 0.105],
  [48, 342, -0.34, -0.36, 0.205],
  [57, 344, -0.145, -0.225, 0.103],
  [72, 347, 0.462, 0.36, 0.155],
] as const;

function BirthCard({
  stage,
  card,
  source,
}: {
  stage: Stage;
  card: (typeof BIRTH_CARDS)[number];
  source: ImageSourcePropType;
}) {
  const { clock, width, height, unit } = stage;
  const [, start, x, y, size] = card;
  const side = size * unit;
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = easeOut(ramp(frame, start - 0.2, start + 5));
    const gather = keys(
      frame,
      [STORY.collapse, 355, 356, 357, 358, STORY.small],
      [1, 0.94, 0.79, 0.57, 0.24, 0],
    );
    return {
      opacity:
        ramp(frame, start - 0.4, start + 1.5) * (frame < STORY.small ? 1 : 0),
      transform: [
        { translateX: x * width * gather },
        { translateY: y * Math.min(height, unit * 1.16) * gather },
        { scale: enter * gather },
      ],
    };
  });
  return (
    <Animated.View style={[styles.card, centered(width, height, side), motion]}>
      <Image source={source} style={styles.photo} fadeDuration={0} />
    </Animated.View>
  );
}

function StartWord({
  clock,
  word,
  index,
  size,
}: {
  clock: Clock;
  word: string;
  index: number;
  size: number;
}) {
  const start = [STORY.firstWord, STORY.secondWord, STORY.thirdWord][index];
  const style = useAnimatedStyle(() => {
    const inProgress = easeOut(ramp(clock.value, start - 0.2, start + 3));
    return {
      opacity: inProgress * (1 - ramp(clock.value, STORY.rewrite - 1, 326)),
      transform: [{ translateY: (1 - inProgress) * size * 0.53 }],
    };
  });
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[styles.text, { fontSize: size }, style]}
    >
      {word}
    </Animated.Text>
  );
}

function Beginnings({ stage, photos }: { stage: Stage } & Frames) {
  const { clock, width, height, unit } = stage;
  const iconSize = unit * 0.111;
  const position = useDerivedValue(() => aperturePosition(clock.value) * width);
  const aperture = useAnimatedStyle(() => ({
    opacity: clock.value >= 306 && clock.value < 347 ? 1 : 0,
    transform: [
      { translateX: position.value - width / 2 },
      { rotate: (position.value / iconSize) * 147 + 'deg' },
    ],
  }));
  const mask = useAnimatedStyle(() => ({
    width: Math.max(0, Math.min(width, position.value + iconSize * 0.11)),
    opacity:
      clock.value >= STORY.rewrite && clock.value < STORY.small
        ? 1 - ramp(clock.value, 355, 358)
        : 0,
  }));
  const collapse = useAnimatedStyle(() => ({
    transform: [
      {
        scale: keys(
          clock.value,
          [354, 355, 356, 357, 358],
          [1, 1, 0.96, 0.73, 0.28],
        ),
      },
    ],
  }));
  return (
    <>
      {photos.length > 0 &&
        BIRTH_CARDS.map(card => (
          <BirthCard
            key={card[0]}
            stage={stage}
            card={card}
            source={photos[card[0] % photos.length]}
          />
        ))}
      <View style={[styles.center, styles.row]}>
        {['It', ' began', ' with'].map((word, index) => (
          <StartWord
            key={word}
            clock={clock}
            word={word}
            index={index}
            size={unit * 0.072}
          />
        ))}
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.reveal, mask]}>
        <Animated.View style={[styles.center, { width }, collapse]}>
          <Copy size={unit * 0.074}>
            One <Text style={styles.blue}>activity.</Text>
          </Copy>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[centered(width, height, iconSize), aperture]}>
        <SvgXml xml={happy} width={iconSize} height={iconSize} />
      </Animated.View>
    </>
  );
}

function GrowthPhoto({
  stage,
  source,
  upper,
}: {
  stage: Stage;
  source: ImageSourcePropType;
  upper: boolean;
}) {
  const { clock, width, height, unit } = stage;
  const side = unit * 0.048;
  const start = upper ? 385.7 : STORY.smallPhoto - 0.25;
  const style = useAnimatedStyle(() => {
    const frame = clock.value;
    const entry = easeOut(ramp(frame, start, start + 3));
    const out = ramp(frame, 422, 427);
    const growth = easeOut(ramp(frame, STORY.growPop, 404));
    const x = upper
      ? keys(
          frame,
          [386, 390, 402, 417, 425],
          [-0.045, 0.061, 0.106, 0.106, 0.32],
        )
      : keys(
          frame,
          [370, 382, 386, 391, 401, 416, 425],
          [0.08, 0.08, 0.085, 0.032, 0.037, 0.037, -0.17],
        );
    const y = upper ? -0.072 - 0.058 * growth - out * 0.11 : 0.061 + out * 0.12;
    return {
      opacity: entry * (1 - out),
      transform: [
        { translateX: x * width },
        { translateY: y * unit },
        { scale: entry * (upper ? 1 + growth * 1.46 : 1) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.card, centered(width, height, side), style]}>
      <Image source={source} style={styles.photo} fadeDuration={0} />
    </Animated.View>
  );
}

function Growth({ stage, photos, total }: { stage: Stage; total: number } & Frames) {
  const { clock, width, unit } = stage;
  const small = useAnimatedStyle(() => ({
    opacity: clock.value >= STORY.small && clock.value < STORY.grow ? 1 : 0,
    transform: [
      {
        translateX:
          width *
          keys(
            clock.value,
            [359, 364, 383, 385, 386],
            [0.083, 0, 0, 0.056, 0.082],
          ),
      },
    ],
  }));
  const bigger = useAnimatedStyle(() => ({
    opacity: clock.value >= STORY.grow && clock.value < STORY.count ? 1 : 0,
    transform: [
      {
        translateX:
          width *
          keys(clock.value, [386, 391, 416, 425], [-0.125, 0, 0, -0.024]),
      },
    ],
  }));
  const emphasize = useAnimatedStyle(() => ({
    transform: [
      {
        scale: keys(
          clock.value,
          [399, 400, 401, 402, 404],
          [1, 1.06, 1.24, 1.42, 1.42],
        ),
      },
    ],
  }));
  return (
    <>
      {total > 1 && (
        <Animated.View style={[styles.center, small]}>
          <Copy size={unit * 0.061}>More activities.</Copy>
        </Animated.View>
      )}
      {photos.length > 0 && (
        <>
          <GrowthPhoto
            stage={stage}
            source={photos[64 % photos.length]}
            upper={false}
          />
          <GrowthPhoto
            stage={stage}
            source={photos[16 % photos.length]}
            upper
          />
        </>
      )}
      <Animated.View style={[styles.center, styles.row, bigger]}>
        <Copy size={unit * 0.059}>In</Copy>
        <Animated.View
          style={[styles.emphasis, { marginLeft: unit * 0.014 }, emphasize]}
        >
          <Copy size={unit * 0.059}>
            <Text style={styles.blue}>total</Text>
          </Copy>
        </Animated.View>
      </Animated.View>
    </>
  );
}

function CounterFrame({
  clock,
  frame,
  total,
  box,
}: {
  clock: Clock;
  frame: number;
  total: number;
  box: ReturnType<typeof counterBox>;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: clock.value === frame ? 1 : 0,
  }));
  const value = activityCountAt(frame, total);
  return (
    <Animated.View style={[box.position, style]}>
      <ActivityTotal value={value} box={box} showUnit={frame >= STORY.countLabel} />
    </Animated.View>
  );
}

function counterBox(width: number, height: number, total: number, mixKinds: number) {
  const { unit, copyWidth } = openingLayout(width, height);
  const digitCount = total.toLocaleString('en-US').length;
  const digitWidth = digitCount * 0.68;
  const fontSize = Math.min(unit * 0.173, (copyWidth - unit * 0.30) / digitWidth);
  const offset = mixKinds > 0 ? 0.222 + (mixKinds > 4 ? 0.024 : 0) : 0.136;
  return {
    unit,
    fontSize,
    numberWidth: digitWidth * fontSize,
    initialShift: (offset - 0.136) * unit,
    position: {
      position: 'absolute' as const,
      left: (width - copyWidth) / 2,
      top: height / 2 - unit * offset,
      width: copyWidth,
    },
  };
}

function ActivityTotal({ value, box, showUnit, gradient = false }: {
  value: number;
  box: ReturnType<typeof counterBox>;
  showUnit: boolean;
  gradient?: boolean;
}) {
  const digits = value.toLocaleString('en-US');
  const unitLabel = value === 1 ? 'activity' : 'activities';
  const lineHeight = box.unit * 0.189;
  const { numberWidth } = box;
  return (
    <View style={[styles.metricRow, { height: lineHeight }]}>
      {gradient ? (
        <Svg width={numberWidth} height={lineHeight}>
          <Defs>
            <LinearGradient id="activity-number" x1="0%" y1="100%" x2="100%" y2="10%">
              <Stop offset="0%" stopColor="#B15948" />
              <Stop offset="48%" stopColor="#80647B" />
              <Stop offset="100%" stopColor="#38668E" />
            </LinearGradient>
          </Defs>
          <SvgText
            x={numberWidth - 1}
            y={lineHeight * 0.87}
            textAnchor="end"
            fill="url(#activity-number)"
            fontSize={box.fontSize}
            fontFamily={insightsRounded('bold').fontFamily}
          >
            {digits}
          </SvgText>
        </Svg>
      ) : (
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.number, styles.metricNumber, { width: numberWidth, fontSize: box.fontSize, lineHeight }]}
        >
          {digits}
        </Text>
      )}
      {showUnit && (
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.activityUnit, { fontSize: box.unit * 0.064, marginBottom: lineHeight * 0.10 }]}>
          {unitLabel}
        </Text>
      )}
    </View>
  );
}

function ActivityMix({ clock, items, unit }: { clock: Clock; items: OpeningStats['activityMix']; unit: number }) {
  const reveal = useDerivedValue(() => smooth(ramp(clock.value, OPENING.activityMix, OPENING.activityMixSettled)));
  const motion = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: 6 * (1 - reveal.value) }],
  }));
  const track = useAnimatedStyle(() => ({
    transform: [{ scaleX: 0.16 + 0.84 * reveal.value }],
  }));
  return (
    <Animated.View style={[styles.mix, { marginTop: unit * 0.036 }, motion]}>
      <Animated.View style={[styles.mixTrack, { height: unit * 0.024 }, track]}>
        {items.map(item => (
          <View key={item.kind} style={{ flexBasis: 0, flexGrow: item.count, backgroundColor: item.color }} />
        ))}
      </Animated.View>
      <View style={styles.mixLegend}>
        {items.map(item => (
          <View key={item.kind} style={styles.mixItem}>
            <View style={[styles.mixSwatch, { backgroundColor: item.color }]} />
            <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.76} style={styles.mixLabel}>
              {item.label}
            </Text>
            <Text allowFontScaling={false} style={styles.mixCount}>{item.count.toLocaleString('en-US')}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

type Habit = NonNullable<OpeningStats['habit']>;

function WeekdayBar({ clock, day, index, max, height }: {
  clock: Clock;
  day: Extract<Habit, { type: 'weekday' }>['days'][number];
  index: number;
  max: number;
  height: number;
}) {
  const barHeight = day.count / max * height;
  const fill = useAnimatedStyle(() => ({
    height: barHeight * easeOut(ramp(clock.value, 522 + index * 2, 541 + index * 2)),
  }));
  const peakLabel = useAnimatedStyle(() => ({ opacity: ramp(clock.value, 543, 554) }));
  return (
    <View style={styles.barColumn}>
      <View style={[styles.barTrack, { height: height + 17 }]}>
        {day.peak && (
          <Animated.Text allowFontScaling={false} style={[styles.barNumber, peakLabel]}>
            {day.count} days
          </Animated.Text>
        )}
        <Animated.View style={[styles.bar, day.peak && styles.peakBar, fill]} />
      </View>
      <Text allowFontScaling={false} style={[styles.barLabel, day.peak && styles.peakLabel]}>{day.label}</Text>
    </View>
  );
}

function HabitCard({ stage, habit }: { stage: Stage; habit: Habit }) {
  const { clock, width, height } = stage;
  const { unit, cardWidth } = openingLayout(width, height);
  const cardHeight = unit * (habit.type === 'weekday' ? 0.635 : 0.39);
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = easeOut(ramp(frame, OPENING.personality - 2, OPENING.personality + 9));
    const exit = ramp(frame, 575, OPENING.memory) ** 2;
    const angles = habitCardAngles(frame);
    return {
      opacity: ramp(frame, OPENING.personality - 1, OPENING.personality + 3) *
        (1 - ramp(frame, 579, OPENING.memory)),
      transform: [
        { translateX: unit * (-0.27 * (1 - enter) + 0.22 * exit) },
        { translateY: unit * (0.052 * (1 - enter) - 0.097 * exit) },
        { perspective: 740 },
        { rotateY: `${angles.yaw}deg` },
        { rotateX: `${angles.pitch}deg` },
        { rotate: `${angles.roll}deg` },
        { scale: 0.81 + 0.19 * enter - 0.19 * exit },
      ],
    };
  });
  const max = habit.type === 'weekday' ? Math.max(...habit.days.map(day => day.count)) : 0;
  return (
    <Animated.View
      style={[
        styles.habitCard,
        {
          left: (width - cardWidth) / 2 + unit * 0.014,
          top: (height - cardHeight) / 2,
          width: cardWidth,
          height: cardHeight,
          paddingHorizontal: unit * 0.048,
          paddingVertical: unit * 0.044,
        },
        motion,
      ]}
    >
      <YearlyRecapPaper width={cardWidth} height={cardHeight} />
      <Text allowFontScaling={false} style={[styles.habitLead, { fontSize: unit * 0.04 }]}>
        {habit.type === 'weekday' ? 'Most active on' : 'Most logged activity'}
      </Text>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
        style={[styles.personality, { fontSize: unit * 0.093 }]}
      >
        {habit.title}
      </Text>
      {habit.type === 'weekday' ? (
        <View style={styles.weekChart}>
          {habit.days.map((day, index) => (
            <WeekdayBar key={day.label} clock={clock} day={day} index={index} max={max} height={unit * 0.252} />
          ))}
        </View>
      ) : (
        <View style={styles.habitCountRow}>
          <View style={[styles.habitDot, { backgroundColor: habit.color }]} />
          <Text allowFontScaling={false} style={styles.habitLead}>{habit.count} sessions</Text>
        </View>
      )}
    </Animated.View>
  );
}

function ActivityCounter({ stage, total, stats, hasMix }: {
  stage: Stage;
  total: number;
  stats: OpeningStats;
  hasMix: boolean;
}) {
  const { clock, width, height } = stage;
  const box = counterBox(width, height, total, hasMix ? stats.activityMix.length : 0);
  const { initialShift } = box;
  const hideAt = stats.habit ? OPENING.personality : OPENING.memory;
  const countFrame = useDerivedValue(() => {
    const frame = clock.value;
    return frame >= STORY.count && frame < STORY.countStop ? Math.floor(frame) : -1;
  });
  const shift = useAnimatedStyle(() => ({
    transform: [{
      translateY: initialShift * (1 - smooth(ramp(clock.value, STORY.countStop, OPENING.activityMix))),
    }],
  }));
  const result = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= STORY.countStop) *
      (1 - ramp(clock.value, hideAt - 13, hideAt + 2)),
    transform: [{ scale: keys(clock.value, [450, 453, 458], [1, 1.03, 1]) }],
  }));
  const days = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, OPENING.days, OPENING.days + 13),
    transform: [{ translateY: 5 * (1 - easeOut(ramp(clock.value, OPENING.days, OPENING.days + 13))) }],
  }));
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, shift]}>
        {Array.from({ length: STORY.countStop - STORY.count }, (_, index) => (
          <CounterFrame key={index} clock={countFrame} frame={STORY.count + index} total={total} box={box} />
        ))}
        <Animated.View style={[box.position, styles.counterResult, result]}>
          <ActivityTotal value={total} box={box} showUnit gradient />
          {stats.activeDays > 0 && (
            <Animated.View style={[styles.metricRow, styles.daysRow, days]}>
              <Text
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.dayNumber, styles.metricNumber, { width: box.numberWidth, fontSize: box.unit * 0.089 }]}
              >
                {stats.activeDays.toLocaleString('en-US')}
              </Text>
              <Text allowFontScaling={false} style={[styles.support, { fontSize: box.unit * 0.056 }]}>
                active {stats.activeDays === 1 ? 'day' : 'days'}
              </Text>
            </Animated.View>
          )}
          {hasMix && <ActivityMix clock={clock} items={stats.activityMix} unit={box.unit} />}
        </Animated.View>
      </Animated.View>
      {stats.habit && <HabitCard stage={stage} habit={stats.habit} />}
    </>
  );
}

export function YearlyRecapStory({
  clock,
  width,
  height,
  unit,
  photos,
  images,
  total,
  stats,
  featured,
}: Stage & Frames & {
  images: Array<SkImage | null>;
  total: number;
  stats: OpeningStats;
  featured?: RecapMoment;
}) {
  const stage = { clock, width, height, unit };
  const featuredKey = featured?.photo ? getPhotoSourceKey(featured.photo) : null;
  const featuredPhotoIndex = featuredKey === null
    ? -1
    : photos.findIndex(photo => getPhotoSourceKey(photo) === featuredKey);
  const hasHabit = stats.habit !== null;
  const hasMix = stats.activityMix.length > 1 && stats.activityMix.reduce((sum, item) => sum + item.count, 0) === total;
  const wallExit = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, STORY.wall, STORY.wall + 6) * wallPresence(clock.value, hasHabit),
    transform: [{ scale: keys(clock.value, [583, 612, 670, 692], [1, 1.20, 1.24, 1.4]) }],
  }));
  return (
    <>
      <YearlyRecapScene clock={clock} start={STORY.photoEntry} end={STORY.memoryEnd}>
        <Memories stage={stage} photos={photos} />
      </YearlyRecapScene>
      <YearlyRecapScene clock={clock} start={STORY.firstWord} end={STORY.small}>
        <Beginnings stage={stage} photos={photos} />
      </YearlyRecapScene>
      <YearlyRecapScene clock={clock} start={WALL_FRAMES.start} end={WALL_FRAMES.end}>
        <Animated.View style={[StyleSheet.absoluteFill, wallExit]}>
          <RecapPhotoWall clock={clock} width={width} height={height} images={images} featuredPhotoIndex={featuredPhotoIndex} hasHabit={hasHabit} hasMix={hasMix} />
        </Animated.View>
      </YearlyRecapScene>
      <YearlyRecapScene clock={clock} start={STORY.small} end={STORY.count + 1}>
        <Growth stage={stage} photos={photos} total={total} />
      </YearlyRecapScene>
      <YearlyRecapScene clock={clock} start={STORY.count} end={OPENING.memory + 2}>
        <ActivityCounter stage={stage} total={total} stats={stats} hasMix={hasMix} />
      </YearlyRecapScene>
    </>
  );
}

function Copy({ children, size }: { children: React.ReactNode; size: number }) {
  return (
    <Text allowFontScaling={false} style={[styles.text, { fontSize: size }]}>
      {children}
    </Text>
  );
}

function centered(width: number, height: number, side: number) {
  return {
    position: 'absolute' as const,
    left: (width - side) / 2,
    top: (height - side) / 2,
    width: side,
    height: side,
    borderRadius: side * 0.13,
  };
}

const styles = StyleSheet.create({
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row' },
  counterResult: { transformOrigin: 'left center' },
  metricRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  metricNumber: { textAlign: 'right' },
  daysRow: { alignItems: 'baseline', marginTop: 2 },
  support: { ...insightsRounded('medium'), color: '#333B48', includeFontPadding: false },
  dayNumber: { ...insightsRounded('bold'), color: CHART_BLUE, includeFontPadding: false },
  mix: { width: '100%' },
  mixTrack: { flexDirection: 'row', overflow: 'hidden', borderRadius: 3, transformOrigin: 'left center' },
  mixLegend: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 5, marginTop: 10 },
  mixItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: 12 },
  mixSwatch: { width: 7, height: 7, borderRadius: 2 },
  mixLabel: { ...insightsText('medium'), color: '#37434F', fontSize: 12, includeFontPadding: false, flex: 1 },
  mixCount: { ...insightsRounded('bold'), color: INK, fontSize: 13, includeFontPadding: false },
  habitCard: {
    position: 'absolute',
    backgroundColor: '#FCFCFA',
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#2B343B',
    shadowOpacity: 0.10,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
  },
  habitLead: { ...insightsText('regular'), fontSize: 13, color: '#535B62', includeFontPadding: false },
  personality: { ...insightsRounded('bold'), color: INK, includeFontPadding: false },
  habitCountRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  habitDot: { width: 7, height: 7, borderRadius: 4 },
  weekChart: { flexDirection: 'row', alignItems: 'flex-end', flex: 1 },
  barColumn: { flex: 1, alignItems: 'center' },
  barTrack: { width: '100%', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#D8DFE5' },
  bar: { width: '56%', backgroundColor: '#ADBAC8' },
  peakBar: { backgroundColor: CHART_BLUE },
  barLabel: { ...insightsText('medium'), includeFontPadding: false, fontSize: 12, color: '#535B62', marginTop: 7 },
  peakLabel: { ...insightsText('semibold'), color: CHART_BLUE },
  barNumber: {
    ...insightsRounded('bold'),
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: 54,
    textAlign: 'center',
    includeFontPadding: false,
    fontSize: 12,
    color: CHART_BLUE,
  },
  reveal: { right: undefined, overflow: 'hidden' },
  card: { overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  text: { ...insightsText('medium'), color: INK, includeFontPadding: false },
  blue: { color: BLUE },
  emphasis: { transformOrigin: 'left center' },
  number: {
    ...insightsRounded('bold'),
    color: INK,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  activityUnit: { ...insightsRounded('semibold'), color: INK },
});
