import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { calm, happy } from '../home/prototypeAssets';
import { insightsText } from './insights-fonts';
import { MONTH_NAMES } from './monthly-recap-model';
import { introDemoMonths, recapDemoPhoto } from './recap-intro-photos';
import type { FlipbookMomentFrame } from './sample-moments';
import { getPhotoSourceKey, resolveSkiaImageSource } from './squircle-geometry';
import { CONFETTI_END, CONFETTI_START, RecapConfetti, RecapPhotoTunnel } from './YearlyRecapIntroEffects';
import { CodaBrand } from './YearlyCodaBrand';
import { CodaGallery } from './YearlyCodaGallery';
import {
  easeOut,
  INTRO_FPS,
  keys,
  ramp,
  stripPosition,
  titleZoom,
  TUNNEL_TILE_COUNT,
} from './yearly-intro-motion';

import { YearlyRecapMoments } from './YearlyRecapMoments';
import { MEMORY_STORIES, MOMENTS } from './yearly-moments-motion';
import { YearlyActivityScenes } from './YearlyActivityScenes';
import { YearlyRecapHighlights } from './YearlyRecapHighlights';
import {
  summarizeYearlyActivity, TIME_INSERT_FRAME, TIME_OFFSET, YEARLY_ACTIVITY_CUES, YEARLY_TIME_CUE,
  yearlyActivityTiming, yearlyOriginalFrame, type collectYearlyEnergy,
} from './yearly-activity-chapters';
import { YearlyTimeScene } from './YearlyTimeScene';
import { YearlyRecapJournal } from './YearlyRecapJournal';
import { YearlyWorkoutChat } from './YearlyWorkoutChat';
import { YearlyWorkoutStories } from './YearlyWorkoutStories';
import { workoutStoryTiming, type WorkoutStory } from './yearly-workout-story';
import { YearlyRecapMilestones, milestoneDetail } from './YearlyRecapMilestones';
import { milestoneClosingFrame, milestoneLayout, milestoneTiming } from './yearly-milestone-motion';
import { describeMilestone, selectYearMilestones } from './yearly-milestones';
import { demoYearlyMoments, selectYearlyMoments, summarizeAnnualMovement, summarizeOpening, type RecapMoment } from './yearly-moments';
import { YearlyRecapStory } from './YearlyRecapStory';
import { closingZoom, OPENING, OPENING_CHECKPOINTS, STORY, recapElapsedFrame, recapPlaybackFrame } from './yearly-story-motion';
import { HIGHLIGHTS } from './yearly-highlight-motion';
import { JOURNAL } from './yearly-journal-motion';
import { CODA } from './yearly-coda-motion';
import { YearlyRecapScene } from './YearlyRecapScene';

const INK = '#202124';
const ACCENT = '#399C62';

// Each row fills four units. A portrait can span the first two rows of the mosaic.
const MOSAICS = [
  [
    [0, 2, 2, 1],
    [0, 0, 1, 2],
    [1, 0, 2, 1],
    [3, 0, 1, 1],
    [1, 1, 1, 1],
    [2, 1, 1, 1],
    [3, 1, 1, 1],
    [2, 2, 2, 1],
    [0, 3, 4, 1],
  ],
  [
    [0, 0, 2, 1],
    [2, 0, 2, 1],
    [0, 1, 1, 1],
    [1, 1, 1, 1],
    [2, 1, 2, 1],
    [0, 2, 1, 1],
    [1, 2, 2, 1],
    [3, 2, 1, 1],
    [0, 3, 4, 1],
  ],
  [
    [1, 0, 2, 1],
    [0, 0, 1, 1],
    [3, 0, 1, 2],
    [0, 1, 2, 1],
    [2, 1, 1, 1],
    [0, 2, 1, 1],
    [1, 2, 1, 1],
    [2, 2, 2, 1],
    [0, 3, 4, 1],
  ],
];
const FIRST_MOSAIC = [
  [1, 0, 2, 1],
  [0, 0, 1, 2],
  [3, 0, 1, 1],
  [1, 1, 1, 1],
  [2, 1, 1, 2],
  [3, 1, 1, 2],
  [0, 2, 1, 1],
  [1, 2, 1, 1],
  [0, 3, 4, 1],
];
const FIRST_ENTRY = [81, 81.7, 82.2, 75, 75.5, 77, 72, 73, 72];
const WORDS = ['The', 'days', 'you', 'trained.'];
type Clock = SharedValue<number>;
type Mosaic = {
  label: string;
  photos: ImageSourcePropType[];
  tiles: number[][];
  rows: number;
};

function EntryTile({
  clock,
  source,
  delay,
  box,
  radius,
}: {
  clock: Clock;
  source: ImageSourcePropType;
  delay: number;
  box: { left: number; top: number; width: number; height: number };
  radius: number;
}) {
  const reveal = useAnimatedStyle(() => {
    const t = easeOut(ramp(clock.value, delay, delay + 4));
    return {
      opacity: ramp(clock.value, delay, delay + 1.15),
      transform: [
        { translateY: (1 - t) * box.height * 0.11 },
        { scale: 0.13 + t * 0.87 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.tile, box, { borderRadius: radius }, reveal]}>
      <Image
        source={source}
        resizeMethod="resize"
        fadeDuration={0}
        style={styles.tileImage}
      />
    </Animated.View>
  );
}

function MonthStrip({
  clock,
  months,
  width,
  height,
}: {
  clock: Clock;
  months: Mosaic[];
  width: number;
  height: number;
}) {
  const stripWidth = Math.min(width * (width > height ? 0.505 : 0.76), 780);
  const cell = stripWidth / 4;
  const row = Math.max(cell * 0.83, width < height ? height * 0.145 : 0);
  const gap = Math.max(2, stripWidth * 0.012);
  const radius = stripWidth * 0.022;
  const caption = stripWidth * 0.115;
  const monthGap = stripWidth * 0.103;
  const monthHeight = (month: Mosaic) => caption + month.rows * row + monthGap;
  const firstHeight = months.length ? monthHeight(months[0]) : 0;
  const total = months.reduce((sum, month) => sum + monthHeight(month), 0);
  const last = months.length
    ? total - monthHeight(months[months.length - 1])
    : 0;
  const stripClock = useDerivedValue(() => Math.min(165, Math.max(71, clock.value)));
  const stripMotion = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: stripPosition(
          stripClock.value,
          height,
          firstHeight,
          last,
          total,
        ),
      },
    ],
  }));
  const firstLabel = useAnimatedStyle(() => ({
    opacity: ramp(stripClock.value, 85.5, 86.5),
  }));
  const finalLabel = useAnimatedStyle(() => ({
    transform: [
      { scale: keys(stripClock.value, [134, 142, 150, 160], [1, 1.1, 1.28, 1]) },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.strip,
        { width: stripWidth, left: (width - stripWidth) / 2 },
        stripMotion,
      ]}
    >
      {months.map(({ label, photos, tiles }, monthIndex) => (
        <View key={label} style={{ height: monthHeight(months[monthIndex]) }}>
          <Animated.Text
            allowFontScaling={false}
            style={[
              styles.monthLabel,
              { height: caption, fontSize: stripWidth * 0.071 },
              monthIndex === 0 && firstLabel,
              monthIndex > 0 && monthIndex === months.length - 1 && finalLabel,
            ]}
          >
            {label}
          </Animated.Text>
          <View>
            {photos.map((source, index) => {
              const [x, y, w, h] = tiles[index];
              const box = {
                left: x * cell,
                top: y * row,
                width: w * cell - gap,
                height: h * row - gap,
              };
              return monthIndex === 0 ? (
                <EntryTile
                  key={index}
                  clock={stripClock}
                  source={source}
                  delay={FIRST_ENTRY[index]}
                  box={box}
                  radius={radius}
                />
              ) : (
                <Image
                  key={index}
                  source={source}
                  resizeMethod="resize"
                  fadeDuration={0}
                  style={[styles.tile, box, { borderRadius: radius }]}
                />
              );
            })}
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

function EndingWord({
  clock,
  index,
  size,
}: {
  clock: Clock;
  index: number;
  size: number;
}) {
  const start = [221, 223, 226, 228][index];
  const style = useAnimatedStyle(() => {
    const t = easeOut(ramp(clock.value, start - 0.35, start + 3));
    return {
      opacity: ramp(clock.value, start - 0.4, start + 1.5),
      transform: [{ translateY: (1 - t) * size * 0.66 }],
    };
  });
  return (
    <Animated.Text
      allowFontScaling={false}
      style={[
        styles.endingWord,
        {
          fontSize: size,
          marginLeft: index ? size * 0.24 : 0,
          color: index === 3 ? ACCENT : INK,
        },
        style,
      ]}
    >
      {WORDS[index]}
    </Animated.Text>
  );
}

export function YearlyRecapIntro({
  year,
  frames,
  demo,
  activityTotal,
  sampleRecap = false,
  moments,
  energy,
  workouts,
  givenName,
  onClose,
}: {
  year: number;
  givenName?: string;
  frames: FlipbookMomentFrame[];
  demo: boolean;
  activityTotal: number;
  sampleRecap?: boolean;
  moments: RecapMoment[];
  energy?: ReturnType<typeof collectYearlyEnergy>;
  workouts?: { personal: WorkoutStory; sample: WorkoutStory };
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const unit = Math.min(width, height * 1.5);
  const elapsed = useSharedValue(0);
  const [previewSample, setPreviewSample] = useState(false);
  const isSample = sampleRecap || previewSample;
  const workoutStory = isSample ? workouts?.sample : workouts?.personal;
  const hasWorkoutStory = !!workoutStory?.cards.length;
  const storyMoments = useMemo(() => isSample ? demoYearlyMoments(year) : moments, [isSample, year, moments]);
  const openingStats = useMemo(() => summarizeOpening(storyMoments), [storyMoments]);
  const selectedMoment = useMemo(() => selectYearlyMoments(storyMoments), [storyMoments]);
  const annualStories = useMemo(() => summarizeAnnualMovement(storyMoments), [storyMoments]);
  const annualStoryCount = annualStories.length;
  const playback = useDerivedValue(() => recapPlaybackFrame(elapsed.value, annualStoryCount));
  const storyTotal = isSample ? storyMoments.length : activityTotal;
  const hasHabit = openingStats.habit !== null;
  const summary = useMemo(() => summarizeYearlyActivity(storyMoments, isSample, energy), [storyMoments, isSample, energy]);
  const hasTime = summary.duration > 0;
  const laterCues = useMemo(() => [
    ...(summary.showEnergy && summary.kcal > 0 ? [YEARLY_ACTIVITY_CUES.energy] : []),
    ...(summary.showPlaces ? [YEARLY_ACTIVITY_CUES.places] : []),
  ], [summary]);
  const { offset: activityOffset, insertedFrames: insertLength } = yearlyActivityTiming(hasTime, laterCues);
  const activityCheckpoints = useMemo(() => laterCues.map(({ start, hold }, index) => ({
    start: index === 0 && hasTime
      ? YEARLY_TIME_CUE.hold + TIME_OFFSET
      : (laterCues[index - 1]?.hold ?? start) + activityOffset,
    hold: hold + activityOffset,
  })), [hasTime, laterCues, activityOffset]);
  const workoutStart = TIME_INSERT_FRAME + insertLength;
  const workoutTiming = useMemo(() =>
    workoutStoryTiming(workoutStart, insertLength, workoutStory?.cards.length ?? 0),
  [workoutStart, insertLength, workoutStory]);
  const { offset: workoutOffset, end: workoutEnd } = workoutTiming;
  const workoutDelta = hasWorkoutStory ? workoutTiming.delta : 0;
  const milestones = useMemo(() => selectYearMilestones(storyMoments, [
    selectedMoment.first, selectedMoment.highlight, summary.trip,
  ]), [storyMoments, selectedMoment, summary.trip]);
  const milestoneStart = JOURNAL.end + insertLength + workoutDelta;
  const milestoneChapter = useMemo(() => milestoneTiming(milestoneStart, milestones.length), [milestoneStart, milestones.length]);
  const { celebration, finish } = milestoneChapter;
  const milestoneEnd = celebration - milestoneStart;
  const clock = useDerivedValue(() => {
    const frame = playback.value;
    if (frame >= milestoneStart) return milestoneClosingFrame(frame, celebration);
    if (!hasWorkoutStory || frame <= workoutStart) return yearlyOriginalFrame(frame, insertLength);
    if (frame < workoutEnd) return JOURNAL.title - 1;
    return yearlyOriginalFrame(frame - workoutDelta, insertLength);
  });
  const milestoneClock = useDerivedValue(() => playback.value - milestoneStart);
  const workoutClock = useDerivedValue(() => playback.value - workoutOffset);
  const activityClock = useDerivedValue(() => playback.value - activityOffset);
  const timeClock = useDerivedValue(() => playback.value - TIME_OFFSET);
  const checkpoints = useMemo(() => [
    ...(storyTotal > 0 ? [OPENING_CHECKPOINTS.activities] : []),
    ...(hasHabit ? [OPENING_CHECKPOINTS.habit] : []),
    ...(annualStoryCount ? [MEMORY_STORIES.first] : []),
    ...(annualStoryCount > 1 ? [MEMORY_STORIES.second] : []),
    ...(hasTime ? [{ start: YEARLY_TIME_CUE.start + TIME_OFFSET, hold: YEARLY_TIME_CUE.hold + TIME_OFFSET }] : []),
    ...activityCheckpoints,
    ...workoutTiming.checkpoints,
    ...milestoneChapter.checkpoints,
  ], [hasHabit, hasTime, annualStoryCount, storyTotal, activityCheckpoints, workoutTiming, milestoneChapter]);
  const [segment, setSegment] = useState({ index: 0, from: 0 });
  const [atCheckpoint, setAtCheckpoint] = useState(false);
  const [finished, setFinished] = useState(false);
  const [firstWidth, setFirstWidth] = useState(0);
  const [secondWidth, setSecondWidth] = useState(0);
  const months = useMemo<Mosaic[]>(() => {
    const samplePhotos = new Map<ImageSourcePropType, number>();
    if (isSample) {
      for (const moment of storyMoments) {
        if (moment.photo) samplePhotos.set(moment.photo, Number(moment.date.slice(5, 7)));
      }
    }
    const groups = MONTH_NAMES.map((label, index) => {
      const anchors = Array.from(samplePhotos).filter(([, month]) => month === index + 1);
      return {
        label,
        photos: demo
          ? [
              ...anchors.map(([photo]) => photo),
              ...introDemoMonths[11 - index].filter(photo => !samplePhotos.has(photo)),
            ].slice(0, 9)
          : frames
              .filter(
                frame =>
                  typeof resolveSkiaImageSource(frame.photoSource) === 'string' &&
                  Number(frame.dateKey.slice(5, 7)) === index + 1,
              )
              .reverse()
              .slice(0, 9)
              .map(frame => frame.photoSource),
      };
    })
      .reverse()
      .filter(month => month.photos.length > 0);

    return groups.map((month, index) => {
      const layout =
        index === 0 ? FIRST_MOSAIC : MOSAICS[index % MOSAICS.length];
      const tiles =
        month.photos.length >= 8
          ? layout.slice(0, month.photos.length)
          : month.photos.map((_, i) => [
              (i % 2) * 2,
              Math.floor(i / 2),
              i === month.photos.length - 1 && i % 2 === 0 ? 4 : 2,
              1,
            ]);
      return {
        ...month,
        tiles,
        rows: Math.max(...tiles.map(([, y, , h]) => y + h)),
      };
    });
  }, [demo, frames, isSample, storyMoments]);
  const tunnelPhotos = useMemo(() => {
    const unique = new Map<string, ImageSourcePropType>();
    // Sample across the strip so both ends of the year reappear in the tunnel.
    const columns = Math.max(...months.map(month => month.photos.length), 0);
    for (let i = 0; i < columns; i++) {
      for (const { photos } of months) {
        const source = photos[i];
        const key = getPhotoSourceKey(source);
        if (source !== undefined && key !== null) unique.set(key, source);
      }
    }
    const featured = selectedMoment.highlight?.photo;
    const featuredKey = featured ? getPhotoSourceKey(featured) : null;
    if (featured && featuredKey !== null) unique.delete(featuredKey);
    const pool = Array.from(unique.values());
    if (featured && featuredKey !== null) pool.unshift(featured);
    const count = Math.min(pool.length, TUNNEL_TILE_COUNT);
    return Array.from(
      { length: count },
      (_, index) => pool[Math.floor((index * pool.length) / count)],
    );
  }, [months, selectedMoment]);

  const measured = firstWidth > 0 && secondWidth > 0;
  const checkpoint = checkpoints[segment.index];
  const milestoneIndex = checkpoint && milestoneEnd && checkpoint.hold >= milestoneStart
    ? segment.index - (checkpoints.length - milestoneChapter.checkpoints.length)
    : -1;
  const activeMilestone = milestones[milestoneIndex - 1];
  const advance = () => {
    if (!atCheckpoint || !checkpoint) return;
    setAtCheckpoint(false);
    setSegment({ index: segment.index + 1, from: checkpoint.hold });
  };
  useEffect(() => {
    if (!measured) return;
    const target = checkpoint?.hold ?? finish;
    const pauses = checkpoint !== undefined;
    const from = recapElapsedFrame(segment.from, annualStoryCount);
    const until = recapElapsedFrame(target, annualStoryCount);
    const frames = checkpoint && 'durationFrames' in checkpoint
      ? Math.ceil((target - segment.from) * checkpoint.durationFrames / (target - checkpoint.start))
      : until - from;
    elapsed.value = from;
    elapsed.value = withTiming(
      until,
      { duration: (frames / INTRO_FPS) * 1000, easing: Easing.linear },
      done => {
        if (!done) return;
        if (pauses) runOnJS(setAtCheckpoint)(true);
        else runOnJS(setFinished)(true);
      },
    );
    return () => cancelAnimation(elapsed);
  }, [annualStoryCount, checkpoint, elapsed, finish, measured, segment]);

  const replay = () => {
    setAtCheckpoint(false);
    setFinished(false);
    setSegment({ index: 0, from: 0 });
  };

  const opener = useAnimatedStyle(() => ({
    opacity: measured && clock.value < 46 ? 1 : 0,
    transform: [
      {
        translateX:
          (secondWidth / 2) * (1 - easeOut(ramp(clock.value, 12, 24))),
      },
    ],
  }));
  const phrase = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 18.5, 22),
    transform: [
      { translateY: (1 - ramp(clock.value, 18.5, 22)) * unit * 0.005 },
    ],
  }));
  const brand = useAnimatedStyle(() => ({
    opacity: clock.value >= 46 && clock.value < 84 ? 1 : 0,
    transform: [
      {
        translateY:
          -height *
          0.64 *
          keys(
            clock.value,
            [71, 74, 77, 80, 82, 84],
            [0, 0.042, 0.13, 0.29, 0.47, 1],
          ),
      },
    ],
  }));
  const mascot = useAnimatedStyle(() => ({
    transform: [
      { rotate: -13 + 373 * easeOut(ramp(clock.value, 46, 64)) + 'deg' },
      { scale: 0.93 + 0.07 * easeOut(ramp(clock.value, 46, 58)) },
    ],
  }));
  const relaxed = useAnimatedStyle(() => ({
    opacity: 1 - ramp(clock.value, 53, 58),
  }));
  const smile = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 53, 58),
  }));
  const headline = useAnimatedStyle(() => ({
    opacity: clock.value >= 162 && clock.value < 201 ? 1 : 0,
    transform: [{ scale: titleZoom(clock.value) }],
  }));
  const lead = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          keys(
            clock.value,
            [162, 164, 167, 170, 173, 178],
            [0.57, 0.3, 0.11, 0.036, 0.009, 0],
          ) * height,
      },
    ],
  }));
  const yearPop = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 172.5, 174),
    transform: [
      {
        scale: keys(
          clock.value,
          [172, 173, 174, 176, 180, 184, 192],
          [0.08, 0.24, 0.51, 0.77, 0.98, 1.02, 1],
        ),
      },
    ],
  }));

  const ending = useAnimatedStyle(() => ({
    opacity: clock.value < STORY.oldCopyEnd ? 1 : 0,
    transform: [{ scale: closingZoom(clock.value) }],
  }));

  const openerSize = unit * (width > height ? 0.083 : 0.077);
  const stage = { clock, width, height, unit };
  const milestoneCard = milestoneLayout(width, height, unit);
  const markSize = unit * 0.123;
  const endSize = unit * (width > height ? 0.067 : 0.068);
  return (
    <View style={styles.root}>
      <View
        style={styles.stage}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
      >
        <Animated.View style={[styles.center, styles.row, opener]}>
          <Text
            allowFontScaling={false}
            onLayout={e => setFirstWidth(e.nativeEvent.layout.width)}
            style={[styles.copy, { fontSize: openerSize }]}
          >
            Activities.
          </Text>
          <Animated.Text
            allowFontScaling={false}
            onLayout={e => setSecondWidth(e.nativeEvent.layout.width)}
            style={[styles.copy, { fontSize: openerSize }, phrase]}
          >
            {' For life.'}
          </Animated.Text>
        </Animated.View>
        <Animated.View style={[styles.center, styles.row, brand]}>
          <Animated.View
            style={[
              { width: markSize, height: markSize, marginRight: unit * 0.023 },
              mascot,
            ]}
          >
            <Animated.View style={[StyleSheet.absoluteFill, relaxed]}>
              <SvgXml xml={calm} width={markSize} height={markSize} />
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, smile]}>
              <SvgXml xml={happy} width={markSize} height={markSize} />
            </Animated.View>
          </Animated.View>
          <Text
            allowFontScaling={false}
            style={[styles.brand, { fontSize: unit * 0.113 }]}
          >
            FitLens
          </Text>
        </Animated.View>
        <YearlyRecapScene clock={clock} start={71} end={165}>
          <MonthStrip clock={clock} months={months} width={width} height={height} />
        </YearlyRecapScene>
        <Animated.View style={[styles.center, headline]}>
          <Animated.Text
            allowFontScaling={false}
            style={[
              styles.copy,
              styles.lead,
              { top: height * 0.31, fontSize: unit * 0.076 },
              lead,
            ]}
          >
            Here's to
          </Animated.Text>
          <Animated.Text
            allowFontScaling={false}
            style={[
              styles.year,
              {
                top: height * 0.44,
                fontSize: unit * 0.225,
                letterSpacing: -unit * 0.009,
              },
              yearPop,
            ]}
          >
            {year}
          </Animated.Text>
          <YearlyRecapScene clock={clock} start={CONFETTI_START} end={CONFETTI_END}>
            <RecapConfetti clock={clock} unit={unit} width={width} height={height} />
          </YearlyRecapScene>
        </Animated.View>
        <YearlyRecapScene clock={clock} start={0} end={OPENING.memoryGone}>
          <RecapPhotoTunnel clock={clock} photos={tunnelPhotos} width={width} height={height}>
            {images => (
              <YearlyRecapScene clock={clock} start={STORY.photoEntry} end={OPENING.memoryGone}>
                <YearlyRecapStory
                  {...stage}
                  photos={tunnelPhotos}
                  images={images}
                  total={storyTotal}
                  stats={openingStats}
                  featured={selectedMoment.highlight}
                />
              </YearlyRecapScene>
            )}
          </RecapPhotoTunnel>
        </YearlyRecapScene>
        <YearlyRecapMoments
          stage={stage}
          storyClock={playback}
          timeClock={hasTime ? timeClock : undefined}
          selected={selectedMoment}
          stories={annualStories}
        />
        {hasTime && (
          <YearlyRecapScene clock={timeClock} start={MOMENTS.end} end={YEARLY_TIME_CUE.end}>
            <YearlyTimeScene stage={{ ...stage, clock: timeClock }} summary={summary} />
          </YearlyRecapScene>
        )}
        {laterCues.length > 0 && (
          <YearlyActivityScenes stage={{ ...stage, clock: activityClock }} summary={summary} />
        )}
        {hasWorkoutStory ? (
          <>
            <YearlyRecapScene clock={workoutClock} start={JOURNAL.panelIn} end={JOURNAL.title + 6} prepareFrames={36}>
              <YearlyWorkoutChat stage={{ ...stage, clock: workoutClock }} givenName={givenName} />
            </YearlyRecapScene>
            {workoutStory && (
              <YearlyRecapScene clock={workoutClock} start={JOURNAL.photoRight} end={workoutEnd - workoutOffset} prepareFrames={20}>
                <YearlyWorkoutStories stage={{ ...stage, clock: workoutClock }} story={workoutStory} />
              </YearlyRecapScene>
            )}
          </>
        ) : (
          <YearlyRecapScene clock={playback} start={HIGHLIGHTS.start + insertLength} end={JOURNAL.panelIn + insertLength} prepareFrames={32}>
            <YearlyRecapHighlights stage={stage} moments={storyMoments} />
          </YearlyRecapScene>
        )}
        <YearlyRecapScene clock={clock} start={JOURNAL.panelIn} end={JOURNAL.end}>
          <YearlyRecapJournal stage={stage} year={year} moments={storyMoments} givenName={givenName}
            skipPanel={hasWorkoutStory} milestoneCover={milestones[0]?.moment} />
        </YearlyRecapScene>
        {milestoneEnd > 0 && (
          <YearlyRecapScene clock={milestoneClock} start={0} end={milestoneEnd} prepareFrames={22}>
            <YearlyRecapMilestones stage={{ ...stage, clock: milestoneClock }} milestones={milestones} />
          </YearlyRecapScene>
        )}
        <YearlyRecapScene clock={playback} start={celebration} end={celebration + CODA.galleryGone - CODA.celebration} prepareFrames={12}>
          <CodaGallery stage={stage} photos={tunnelPhotos} sample={isSample} />
        </YearlyRecapScene>
        <YearlyRecapScene clock={clock} start={CODA.badge}>
          <CodaBrand
            stage={stage}
            year={year}
            photos={isSample ? [recapDemoPhoto(32), recapDemoPhoto(9)] : tunnelPhotos}
          />
        </YearlyRecapScene>
        <Animated.View style={[styles.center, styles.row, ending]}>
          {WORDS.map((word, index) => (
            <EndingWord key={word} clock={clock} index={index} size={endSize} />
          ))}
        </Animated.View>
      </View>
      {atCheckpoint && milestoneIndex >= 0 && (
        <Pressable
          onPress={advance}
          accessibilityRole="button"
          accessibilityLabel={activeMilestone
            ? [activeMilestone.label, activeMilestone.moment.title, milestoneDetail(activeMilestone),
              describeMilestone(activeMilestone)].join(', ')
            : year + ' year milestones'}
          accessibilityHint={activeMilestone ? 'Advance the recap' : 'Open the milestone cards'}
          style={{
            position: 'absolute', left: (width - milestoneCard.cardWidth) / 2,
            top: milestoneCard.cardTop, width: milestoneCard.cardWidth, height: milestoneCard.cardHeight,
          }}
        />
      )}
      <SafeAreaView style={styles.controls} pointerEvents="box-none">
        <View style={styles.controlRow}>
          {isSample && <Text style={styles.sampleLabel}>Sample recap</Text>}
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close flipbook"
            style={styles.action}
          >
            <Text style={styles.controlText}>Close</Text>
          </Pressable>
        </View>
        {atCheckpoint && checkpoint && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={styles.secondaryAction}
              onPress={() => {
                setAtCheckpoint(false);
                setSegment({ index: segment.index, from: checkpoint.start });
              }}
            >
              <Text style={styles.controlText}>Replay scene</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[styles.action, styles.continue]}
              onPress={advance}
            >
              <Text style={[styles.controlText, styles.continueText]}>{milestoneIndex === 0 ? 'Open milestones' : 'Continue'}</Text>
            </Pressable>
          </View>
        )}
        {finished && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={styles.action}
              onPress={replay}
            >
              <Text style={styles.controlText}>Replay</Text>
            </Pressable>
            {demo && !isSample && (
              <Pressable
                accessibilityRole="button"
                style={styles.action}
                onPress={() => {
                  setPreviewSample(true);
                  replay();
                }}
              >
                <Text style={styles.controlText}>View sample</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              style={[styles.action, styles.continue]}
              onPress={onClose}
            >
              <Text style={[styles.controlText, styles.continueText]}>
                Done
              </Text>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFF' },
  stage: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row' },
  copy: { ...insightsText('medium'), color: INK, includeFontPadding: false },
  brand: {
    ...insightsText('medium'),
    color: '#626762',
    includeFontPadding: false,
  },
  strip: { position: 'absolute', top: 0 },
  monthLabel: {
    ...insightsText('medium'),
    color: INK,
    includeFontPadding: false,
    alignSelf: 'flex-start',
    transformOrigin: 'left center',
  },
  tile: { position: 'absolute', overflow: 'hidden' },
  tileImage: { width: '100%', height: '100%' },
  lead: { position: 'absolute' },
  year: {
    ...insightsText('bold'),
    position: 'absolute',
    color: INK,
    includeFontPadding: false,
  },
  endingWord: { ...insightsText('medium'), includeFontPadding: false },
  controls: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  controlRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sampleLabel: { ...insightsText('regular'), color: '#535B62', fontSize: 12 },
  action: {
    borderRadius: 18,
    backgroundColor: '#FCFBF8',
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
  },
  secondaryAction: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
  actions: {
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  continue: { backgroundColor: '#243F35' },
  controlText: { ...insightsText('medium'), color: '#243F35', fontSize: 14 },
  continueText: { color: '#FFFFFF' },
});
