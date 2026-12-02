import React from 'react';
import { YearlyRecapScene } from './YearlyRecapScene';
import {
  Canvas, interpolateColors, LinearGradient, matchFont, Path, Text as SkiaText,
} from '@shopify/react-native-skia';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { YearlyAnnualStoryCard } from './YearlyAnnualStoryCard';
import { insightsText } from './insights-fonts';
import { easeOut, keys, ramp, smooth } from './yearly-intro-motion';
import { HIGHLIGHTS, collageExitAt } from './yearly-highlight-motion';
import {
  MEMORY_STORIES,
  MOMENTS,
  PORTRAIT_COLLAGE,
  RIGHT_COLLAGE_TILE_HEIGHTS,
  collageCaptionLead,
  momentCollageUp,
  memoryStoryPose,
} from './yearly-moments-motion';
import { selectYearlyMoments, yearlyMomentColor, type AnnualMovementStory, type RecapMoment } from './yearly-moments';

const INK = '#202124';
type Stage = {
  clock: SharedValue<number>;
  width: number;
  height: number;
  unit: number;
};
type Selection = ReturnType<typeof selectYearlyMoments>;
function AnnualStory({ stage, story, index, count, width: w, height: h }: {
  stage: Stage; story: AnnualMovementStory; index: number; count: number; width: number; height: number;
}) {
  const { clock, width, height } = stage;
  const centerY = height * (height > width ? 0.45 : 0.5);
  const paired = count > 1;
  const motion = useAnimatedStyle(() => {
    const frame = memoryStoryPose(clock.value, index, paired);
    return {
      opacity: frame.opacity,
      zIndex: frame.focus > 0.46 ? 2 : 1,
      transform: [
        { translateX: frame.x * width },
        { translateY: frame.y * h },
        { scale: 0.51 + 0.49 * frame.focus - 0.08 * frame.retreat },
      ],
    };
  });
  return (
    <Animated.View style={[styles.storyCard, {
      width: w, height: h, left: (width - w) / 2, top: centerY - h / 2,
    }, motion]}>
      <YearlyAnnualStoryCard story={story} clock={clock} index={index} count={count} width={w} height={h} />
    </Animated.View>
  );
}

function AnnualStorySequence({ stage, stories }: { stage: Stage; stories: AnnualMovementStory[] }) {
  const { clock, width, height } = stage;
  const w = Math.min(width * 0.86, height * (height > width ? 0.74 : 0.86), 380);
  const h = Math.min(w * 1.1, Math.max(255, height * 0.61));
  const top = height * (height > width ? 0.45 : 0.5) - h * 0.27;
  const leadStart = useDerivedValue(() => smooth(ramp(clock.value, 507, 527)));
  const leadEnd = useDerivedValue(() => smooth(ramp(clock.value, 499, 519)));
  const ribbonStart = useDerivedValue(() => smooth(ramp(clock.value, 561, 586)));
  const ribbonEnd = useDerivedValue(() => smooth(ramp(clock.value, 538, 555)));
  const intro = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 517, 520) * (1 - ramp(clock.value, 540, 543)),
    transform: [{ translateY: 9 * (1 - ramp(clock.value, 517, 520)) }],
  }));
  const caption = useAnimatedStyle(() => ({
    opacity: 1 - ramp(clock.value, 554, 562),
    transform: [{ translateY: -24 * smooth(ramp(clock.value, 551, 566)) }],
  }));
  const down = useAnimatedStyle(() => ({ opacity: Number(clock.value >= 543) }));
  const memory = useAnimatedStyle(() => ({ opacity: Number(clock.value >= 548) }));
  const lane = useAnimatedStyle(() => ({ opacity: Number(clock.value >= 553) }));
  return (
    <>
      <Animated.Text style={[styles.storyHeading, { top: height * 0.46 }, intro]}>All the ways you moved</Animated.Text>
      <Animated.View style={[styles.storyHeading, styles.word, { top: top - 43 }, caption]}>
        <Animated.Text style={[styles.storyHeadingText, down]}>Your</Animated.Text>
        <Animated.Text style={[styles.storyHeadingText, memory]}> year in</Animated.Text>
        <Animated.Text style={[styles.storyHeadingText, lane]}> motion</Animated.Text>
      </Animated.View>
      {stories.map((story, index) => (
        <AnnualStory key={story.kind} stage={stage} story={story} index={index}
          count={stories.length} width={w} height={h} />
      ))}
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path
          path={`M ${width * 0.31} ${height * 0.87} C ${width * 0.42} ${height * 0.68} ${width * 0.66} ${height * 0.48} ${width * 0.62} ${height * 0.35} C ${width * 0.60} ${height * 0.25} ${width * 0.47} ${height * 0.26} ${width * 0.49} ${height * 0.39}`}
          start={leadStart} end={leadEnd} color="#E9B814" style="stroke" strokeWidth={2} strokeCap="round"
        />
        <Path
          path={`M -9 ${top - 48} C ${width * 0.15} ${top + 42} ${width * 0.31} ${top + 47} ${width * 0.57} ${top + 13} S ${width * 0.84} ${top - 28} ${width + 12} ${top + 28}`}
          start={ribbonStart} end={ribbonEnd} style="stroke" strokeWidth={2.6} strokeCap="round"
        >
          <LinearGradient start={{ x: 0, y: top }} end={{ x: width, y: top }}
            colors={['#E9B814', '#E9B814', '#D84942', '#D84942', '#E9B814', '#E9B814']}
            positions={[0, 0.24, 0.25, 0.78, 0.79, 1]} />
        </Path>
      </Canvas>
    </>
  );
}

function ColorLetter({
  clock,
  letter,
  index,
  count,
  size,
}: {
  clock: SharedValue<number>;
  letter: string;
  index: number;
  count: number;
  size: number;
}) {
  const at = index / Math.max(1, count - 1);
  const style = useAnimatedStyle(() => {
    const f = clock.value;
    const progress =
      ramp(f, MOMENTS.colorIn + at * 10, MOMENTS.colorIn + 2 + at * 10) *
      (1 - ramp(f, 700 + at * 10, MOMENTS.colorOut - (1 - at) * 10));
    const color = interpolateColor(
      at,
      [0, 0.31, 0.67, 1],
      ['#4285E8', '#D54337', '#DC9D2D', '#3E9365'],
    );
    return { color: interpolateColor(progress, [0, 1], [INK, color]) };
  });
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[styles.ink, { fontSize: size }, style]}
    >
      {letter}
    </Animated.Text>
  );
}

const SWEEP_STOPS = Array.from({ length: 25 }, (_, i) => i / 24);
const SWEEP_INK = SWEEP_STOPS.map(() => INK);

function AddedUp({ clock, size }: { clock: SharedValue<number>; size: number }) {
  const font = React.useMemo(() => matchFont({
    fontFamily: Platform.OS === 'android' ? 'sans-serif' : 'System',
    fontSize: size,
    fontWeight: '500',
  }), [size]);
  const colors = useDerivedValue(() => {
    const frame = clock.value;
    if (frame < 687 || frame > 714) return SWEEP_INK;
    return SWEEP_STOPS.map(at => {
      const hue = interpolateColors(at, [0, 0.32, 0.68, 1], ['#5484D8', '#D64C55', '#D49E20', '#3B906F']);
      const reveal = smooth(ramp(frame, 687 + at * 12, 690 + at * 12));
      const erase = smooth(ramp(frame, 699 + at * 11, 703 + at * 11));
      return interpolateColors(reveal * (1 - erase), [0, 1], [INK, hue]);
    });
  });
  if (!font) return <Text style={[styles.ink, { fontSize: size }]}>added up</Text>;
  const width = font.measureText('added up').width + size * 0.12;
  return (
    <Canvas style={{ width, height: size * 1.33 }} accessibilityLabel="added up">
      <SkiaText text="added up" font={font} x={0} y={size * 0.94}>
        <LinearGradient
          start={{ x: 0, y: 0 }}
          end={{ x: width, y: 0 }}
          colors={colors}
          positions={SWEEP_STOPS}
        />
      </SkiaText>
    </Canvas>
  );
}

function MinutesEcho({ stage, index, size }: { stage: Stage; index: number; size: number }) {
  const { clock, width, height } = stage;
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const row = easeOut(ramp(frame, 664 + index, 670 + index));
    const entry = keys(frame, [649, 650, 651, 652, 653, 654, 658], [0.44, 0.32, 0.17, 0.10, 0.06, 0.035, 0]);
    const slide = keys(frame - index, [677, 678, 679, 680, 681, 682, 684, 686], [0, 0.021, 0.06, 0.13, 0.25, 0.42, 0.8, 1.1]);
    return {
      opacity: (index ? row * 0.6 ** index : 1) * Number(frame >= 650 && frame < 688),
      transform: [
        { translateX: width * slide },
        { translateY: height * (entry - 0.065 * row) + index * size * 1.13 * row },
        { scale: 1 - 0.095 * index },
      ],
    };
  });
  return <Animated.Text style={[styles.transitionText, { top: height * 0.48, fontSize: size }, motion]}>{'the minutes'}</Animated.Text>;
}

function TimeLead({ stage }: { stage: Stage }) {
  const { clock, width, height, unit } = stage;
  const size = Math.min(32, unit * 0.074);
  const and = useAnimatedStyle(() => {
    const frame = clock.value;
    const split = keys(frame, [641, 644, 647, 650, 652, 654], [0, 0.016, 0.06, 0.15, 0.26, 0.55]);
    return { transform: [{ translateX: -width * split }] };
  });
  const then = useAnimatedStyle(() => {
    const frame = clock.value;
    const split = keys(frame, [641, 644, 647, 650, 652, 654], [0, 0.016, 0.06, 0.15, 0.26, 0.55]);
    return { transform: [{ translateX: width * split }] };
  });
  const entry = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= 630 && clock.value < 654),
    transform: [{ translateY: height * 0.04 * (1 - easeOut(ramp(clock.value, 630, 634))) }],
  }));
  return (
    <>
      <Animated.View style={[styles.transitionWords, { top: height * 0.48, gap: size * 0.25 }, entry]}>
        <Animated.Text style={[styles.ink, { fontSize: size }, and]}>And</Animated.Text>
        <Animated.Text style={[styles.ink, { fontSize: size }, then]}>then</Animated.Text>
      </Animated.View>
      {[4, 3, 2, 1, 0].map(index => <MinutesEcho key={index} stage={stage} index={index} size={size * 1.2} />)}
    </>
  );
}

function CollageColumn({
  clock,
  width,
  height,
  moments,
  left,
}: Stage & { moments: RecapMoment[]; left: boolean }) {
  const portrait = height > width;
  const cardWidth = width * (portrait ? 0.225 : 0.206);
  const cardHeight = height * (portrait ? PORTRAIT_COLLAGE.tileHeight : 0.53);
  const start = left ? MOMENTS.collageLeft : MOMENTS.collageRight;
  const style = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= start),
    transform: [
      {
        translateX:
          width *
          keys(
            clock.value,
            [start - 1, start, start + 3, start + 8, start + 17],
            [-0.61, -0.39, -0.17, -0.028, 0],
          ),
      },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.column,
        {
          left: width * (left ? 0.07 : 0.33),
          top:
            height *
            (portrait
              ? left
                ? PORTRAIT_COLLAGE.leftTop
                : PORTRAIT_COLLAGE.rightTop
              : left
              ? 0.012
              : -0.305),
          width: cardWidth,
          gap: height * (portrait ? PORTRAIT_COLLAGE.gap : 0.06),
        },
        style,
      ]}
    >
      {moments.map((moment, index) => (
        <View
          key={moment.id}
          style={[
            styles.tile,
            {
              height: cardHeight * (left ? 1 : RIGHT_COLLAGE_TILE_HEIGHTS[index]),
              borderRadius: cardWidth * 0.12,
              backgroundColor: moment.photo
                ? '#26322C'
                : `${yearlyMomentColor(moment.kind)}20`,
            },
          ]}
        >
          {moment.photo ? (
            <Image
              source={moment.photo}
              fadeDuration={0}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <Text
              numberOfLines={2}
              style={[
                styles.ink,
                { fontSize: cardWidth * 0.12, textAlign: 'center' },
              ]}
            >
              {moment.title}
            </Text>
          )}
        </View>
      ))}
    </Animated.View>
  );
}

function Collage({ stage, selection, leadsToTime }: { stage: Stage; selection: Selection; leadsToTime: boolean }) {
  const { clock, width, height, unit } = stage;
  const sequence = selection.highlight
    ? [selection.highlight, ...selection.collage.filter(moment => moment.id !== selection.highlight?.id)].slice(0, 5)
    : selection.collage;
  const left = sequence.filter((_, i) => i % 2 !== 0);
  const right = sequence.filter((_, i) => i % 2 === 0);
  const portrait = height > width;
  const gymOnly =
    selection.collage.length > 0 &&
    selection.collage.every(moment => moment.kind === 'gym');
  const first = gymOnly ? 'Session after' : 'The ways';
  const second = gymOnly ? 'session' : 'you moved';
  const lift = useAnimatedStyle(() => ({
    opacity: Number(clock.value < HIGHLIGHTS.collageGone),
    transform: [
      {
        translateY:
          -height * (
            momentCollageUp(clock.value, 704) * (portrait ? PORTRAIT_COLLAGE.lift : 0.22) +
            collageExitAt(clock.value)
          ),
      },
    ],
  }));
  const slide = useAnimatedStyle(() => ({
    opacity: Number(clock.value >= MOMENTS.collageCopy),
    transform: [
      {
        translateX:
          width *
          keys(
            clock.value,
            [679, 680, 682, 685, 693, 711],
            [-0.86, -0.75, -0.5, -0.31, -0.06, 0],
          ),
      },
    ],
  }));
  const firstUp = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: -height * collageCaptionLead(clock.value),
      },
    ],
  }));
  const size = unit * (portrait ? (leadsToTime ? 0.075 : 0.053) : 0.082);
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, lift]}
      pointerEvents="none"
    >
      <CollageColumn {...stage} moments={right} left={false} />
      <CollageColumn {...stage} moments={left} left />
      <Animated.View
        style={[
          styles.column,
          {
            top: height * (portrait ? 0.52 : 0.46),
            left: width * (leadsToTime ? 0.59 : 0.6),
            gap: size * 0.02,
          },
          slide,
        ]}
      >
        {leadsToTime ? <AddedUp clock={clock} size={size} /> : (
          <>
            <Animated.Text allowFontScaling={false} style={[styles.ink, { fontSize: size }, firstUp]}>
              {first}
            </Animated.Text>
            <View style={styles.word}>
              {Array.from(second).map((letter, index) => (
                <ColorLetter
                  key={index}
                  clock={clock}
                  letter={letter}
                  index={index}
                  count={second.length}
                  size={size}
                />
              ))}
            </View>
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

export function YearlyRecapMoments({ stage, storyClock, timeClock, selected, stories }: {
  stage: Stage; storyClock: SharedValue<number>; timeClock?: SharedValue<number>;
  selected: Selection; stories: AnnualMovementStory[];
}) {
  const collageStage = timeClock ? { ...stage, clock: timeClock } : stage;
  return (
    <>
      {stories.length > 0 && (
        <YearlyRecapScene clock={storyClock} start={MEMORY_STORIES.first.start} end={MEMORY_STORIES.exit} prepareFrames={18}>
          <AnnualStorySequence stage={{ ...stage, clock: storyClock }} stories={stories} />
        </YearlyRecapScene>
      )}
      <YearlyRecapScene clock={collageStage.clock} start={timeClock ? 630 : MOMENTS.collageCopy} end={HIGHLIGHTS.collageGone}>
        {timeClock && <TimeLead stage={collageStage} />}
        <Collage stage={collageStage} selection={selected} leadsToTime={timeClock !== undefined} />
      </YearlyRecapScene>
    </>
  );
}

const styles = StyleSheet.create({
  storyHeading: { position: 'absolute', left: 0, right: 0, textAlign: 'center', justifyContent: 'center', ...insightsText('semibold'), color: INK, fontSize: 19 },
  storyHeadingText: { ...insightsText('semibold'), color: INK, fontSize: 19 },
  storyCard: { position: 'absolute' },
  ink: { ...insightsText('medium'), color: INK, includeFontPadding: false },
  transitionWords: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  transitionText: { position: 'absolute', left: 0, right: 0, textAlign: 'center', ...insightsText('medium'), color: INK, includeFontPadding: false },
  column: { position: 'absolute' },
  word: { flexDirection: 'row' },
  tile: { overflow: 'hidden', justifyContent: 'center', padding: 3 },
});
