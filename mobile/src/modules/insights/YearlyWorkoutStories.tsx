import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { AnatomyFigureSvg } from './AnatomyFigureSvg';
import { insightsText } from './insights-fonts';
import { trainingVolumeArt } from './assets/training-volume-art';
import type { TrainingFocusSummary } from './training-focus-model';
import { MONTH_NAMES, MONTH_SHORT } from './monthly-recap-model';
import { keys, ramp } from './yearly-intro-motion';
import { JOURNAL as J, journalPhotoEntry } from './yearly-journal-motion';
import type { JournalStage } from './YearlyRecapJournal';
import { SMALL_CAR_WEIGHT_KG, trainingVolumeComparison, WORKOUT_STORY as STORY, workoutStoryHold, type WorkoutStory, type WorkoutStoryCard } from './yearly-workout-story';
import { workoutChatLayout, workoutChatScroll } from './yearly-workout-chat-motion';
import { firstWorkoutCardPose, incomingWorkoutCardPose, outgoingWorkoutCardPose, workoutCoverProgress } from './yearly-workout-card-motion';

const TITLES: Record<WorkoutStoryCard, string> = {
  volume: 'Training volume', sets: 'Sets and reps', focus: 'Training Focus', halves: 'How your focus changed',
};
const COLORS: Record<WorkoutStoryCard, string> = {
  volume: '#FFF2DB', sets: '#E9EFFB', focus: '#EAF3EE', halves: '#EEF4F0',
};
const IGNORE_PRESS = () => {};
const number = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });

function VolumeChart({ story, height }: { story: WorkoutStory; height: number }) {
  const peak = Math.max(...story.months);
  const peakMonth = story.months.indexOf(peak);
  const hasComparison = story.months.filter(value => value > 0).length > 1;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(peak / 2, 0.01)));
  const step = ([1, 2, 2.5, 5, 10].find(value => value * magnitude >= peak / 2) ?? 10) * magnitude;
  const max = step * 2;
  return (
    <View style={styles.volumeChart}>
      <Text style={styles.label}>Monthly volume · kg</Text>
      <View
        accessible
        accessibilityLabel={story.months.map((value, month) => MONTH_NAMES[month] + ': ' + number(value) + ' kilograms').join(', ')}
        style={styles.plot}
      >
        <View style={[styles.scale, { height }]}>
          {[max, step, 0].map(value => <Text key={value} style={styles.axis}>{number(value)}</Text>)}
        </View>
        <View style={styles.series}>
          <View style={[styles.grid, { height }]}>
            {[0, 1, 2].map(line => <View key={line} style={styles.gridLine} />)}
          </View>
          <View style={styles.bars}>
            {story.months.map((value, month) => (
              <View key={month} style={styles.month}>
                <View style={[styles.barTrack, { height }]}>
                  <View style={[styles.bar, value === peak && styles.peak, { height: value / max * height }]} />
                </View>
                {(month % 3 === 0 || month === 11) && <Text style={styles.monthLabel}>{MONTH_SHORT[month]}</Text>}
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={styles.volumePeak}>
        <Text style={styles.label}>{hasComparison ? 'Peak month' : 'Volume logged in'}</Text>
        <Text style={styles.peakValue}>{MONTH_NAMES[peakMonth]}{hasComparison ? ' · ' + number(peak) + ' kg' : ''}</Text>
      </View>
    </View>
  );
}

function FocusShare({ focus }: { focus: TrainingFocusSummary }) {
  const zones = focus.zoneShares.filter(share => share.pct > 0);
  return (
    <View style={styles.focusShare}>
      <View style={styles.zoneBar}>
        {zones.map(share => <View key={share.zone} style={{ flex: share.pct, backgroundColor: share.color }} />)}
      </View>
      <View style={styles.zoneLabels}>
        {zones.map(share => (
          <View style={styles.zoneLabel} key={share.zone}>
            <View style={[styles.dot, { backgroundColor: share.color }]} />
            <Text style={styles.label}>{share.label} {share.pct}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const WorkoutCardBody = React.memo(function WorkoutCardBody({ kind, story, width, height }: {
  kind: WorkoutStoryCard; story: WorkoutStory; width: number; height: number;
}) {
  const lead = story.focus.rankedMuscles[0];
  const lift = lead?.exercises[0];
  const favorite = story.topExercises[0];
  const frontLead = story.halves[0]?.rankedMuscles[0]?.label;
  const backLead = story.halves[1]?.rankedMuscles[0]?.label;
  const artWidth = Math.min(height * 0.34, width * 0.70);
  return (
    <View style={[styles.card, { backgroundColor: COLORS[kind], padding: width * 0.075 }]}>
      <Text style={[styles.title, { fontSize: Math.min(width * 0.087, height * 0.085) }]}>{TITLES[kind]}</Text>
      {kind === 'volume' && <>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.hero, { fontSize: width * 0.16 }]}>
          {number(story.summary.volumeKg)}<Text style={styles.unit}> kg</Text>
        </Text>
        <Text style={styles.body}>Total weight logged across {number(story.summary.sessions)} {story.summary.sessions === 1 ? 'workout' : 'workouts'}.</Text>
        <View style={styles.volumeArt}>
          <View style={styles.illustration}>
            <View style={[styles.artBackdrop, { width: artWidth * 1.10, height: artWidth * 0.40 }]} />
            <Image source={trainingVolumeArt} style={{ width: artWidth, height: artWidth * 0.52 }} resizeMode="contain"
              accessible={false} fadeDuration={0} />
          </View>
          <Text style={styles.comparison}>{trainingVolumeComparison(story.summary.volumeKg)}</Text>
          <Text style={styles.comparisonUnit}>Using {number(SMALL_CAR_WEIGHT_KG)} kg per car</Text>
        </View>
        <VolumeChart story={story} height={height * 0.155} />
      </>}
      {kind === 'sets' && <>
        <View style={styles.metrics}>
          <View style={styles.stat}><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.hero, { fontSize: width * 0.124 }]}>{number(story.summary.sets)}</Text><Text style={styles.label}>Sets logged</Text></View>
          {story.reps > 0 && (
            <View style={styles.stat}><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.hero, { fontSize: width * 0.124 }]}>{number(story.reps)}</Text><Text style={styles.label}>Reps logged</Text></View>
          )}
        </View>
        {favorite && <View style={styles.liftPanel}>
          <Text style={styles.liftLabel}>{favorite.count > 1 ? 'The lift you came back to' : 'From your workout log'}</Text>
          <Text numberOfLines={2} style={styles.liftName}>{favorite.name}</Text>
          <Text style={styles.liftBody}>You logged it in {favorite.count} of your {story.summary.sessions} {story.summary.sessions === 1 ? 'workout' : 'workouts'}.</Text>
        </View>}
        {story.topExercises.slice(1).filter(item => item.count > 1).map(item => (
          <View key={item.id} style={styles.ranking}>
            <View style={styles.rankLine}>
              <Text numberOfLines={1} style={[styles.body, styles.rankName]}>{item.name}</Text>
              <Text style={styles.label}>{item.count} workouts</Text>
            </View>
            <View style={styles.rankTrack}>
              <View style={[styles.rankFill, { width: (item.count / favorite.count * 100) + '%' }]} />
            </View>
          </View>
        ))}
      </>}
      {kind === 'focus' && <>
        {lead && <Text style={styles.exerciseName}>{lead.label} took the lead</Text>}
        {!!lift && <Text style={styles.body}>{lift.name} was among the lifts that worked this area.</Text>}
        <View style={styles.figures}>
          {(['front', 'back'] as const).map(side => <AnatomyFigureSvg key={side}
            gender="male" side={side} muscles={story.focus.muscles}
            selectedMuscle={null} activeZone={null} width={width * 0.35} height={height * 0.46}
            onSelectMuscle={IGNORE_PRESS} onPressSilhouette={IGNORE_PRESS} />)}
        </View>
        <Text style={styles.label}>{story.focus.mappedSets < story.focus.totalSets
          ? 'Training split · ' + story.focus.mappedSets + ' mapped sets'
          : 'Where your training went'}</Text>
        <FocusShare focus={story.focus} />
      </>}
      {kind === 'halves' && <>
        {frontLead && backLead && <Text style={styles.body}>{frontLead === backLead
          ? frontLead + ' led in both halves of the year.'
          : frontLead + ' led early on. In the second half, ' + backLead + ' took the lead.'}</Text>}
        {story.halves.map((half, index) => <View key={index} style={styles.exercise}>
          <Text style={styles.label}>{index ? 'Jul–Dec' : 'Jan–Jun'}</Text>
          <Text style={styles.exerciseName}>{half.rankedMuscles[0]?.label}</Text>
          <FocusShare focus={half} />
        </View>)}
      </>}
    </View>
  );
});

function workoutCardLayout(width: number, height: number, count: number) {
  const portrait = height > width;
  const cardWidth = Math.min(width * (portrait ? 0.86 : 0.49), 450);
  const cardHeight = Math.min(height * (portrait ? 0.66 : 0.83), cardWidth * 1.60);
  const chat = workoutChatLayout(width, height);
  const previewWidth = Math.min(chat.panelWidth * 0.92 / count, chat.panelWidth * 0.6);
  const restScale = previewWidth / cardWidth;
  return { ...chat, cardWidth, cardHeight, restScale, previewWidth, previewHeight: cardHeight * restScale };
}

function WorkoutStoryTile({ stage, story, kind, index, layout }: {
  stage: JournalStage; story: WorkoutStory; kind: WorkoutStoryCard; index: number;
  layout: ReturnType<typeof workoutCardLayout>;
}) {
  const { clock, width, height } = stage;
  const { cardWidth, cardHeight, panelWidth, panelHeight, galleryTop, top, restScale, previewWidth, previewHeight } = layout;
  const between = previewWidth * 1.06;
  const restX = (index - (story.cards.length - 1) * 0.5) * between;
  const hold = workoutStoryHold(index);
  const previousHold = workoutStoryHold(index - 1);
  const inactivePreview = STORY.firstFocus + 9;
  const motionFrame = useDerivedValue(() => {
    const frame = clock.value;
    if (index && frame > inactivePreview && frame < previousHold) return inactivePreview;
    return Math.min(hold + STORY.exitFrames, Math.max(J.photoRight - 1, frame));
  });
  const hot = useAnimatedStyle(() => {
    const frame = motionFrame.value;
    let pose;
    if (frame >= hold) {
      pose = outgoingWorkoutCardPose(frame - hold, width, height, restScale);
    } else if (index === 0 && frame >= STORY.firstFocus) {
      const restY = top + galleryTop - panelHeight * workoutChatScroll(STORY.firstFocus) + previewHeight / 2 - height / 2;
      pose = firstWorkoutCardPose(frame - STORY.firstFocus, restScale, restX, restY);
    } else if (index > 0 && frame >= previousHold) {
      pose = incomingWorkoutCardPose(frame - previousHold, width, height, index);
    } else {
      const reveal = journalPhotoEntry(frame, J.photoRight + (story.cards.length - index - 1) * 4);
      const sweep = keys(frame, [1097, 1100, 1104, 1108, 1113, 1120, 1143], [0, 0.08, 0.33, 0.66, 0.95, 1, 1]);
      const railY = top + galleryTop - panelHeight * workoutChatScroll(frame) + previewHeight / 2 - height / 2;
      pose = {
        opacity: reveal * (index ? 1 - ramp(frame, STORY.firstFocus, STORY.firstFocus + 8) : 1),
        x: restX - (1 - sweep) * panelWidth * 0.23 + (1 - reveal) * panelWidth * 0.17,
        y: railY + previewHeight * 0.36 * (1 - reveal),
        scale: Math.max(0.015, restScale * reveal),
        rotation: (index % 2 ? 5 : -5) * (1 - reveal),
      };
    }
    return {
      opacity: pose.opacity,
      transform: [
        { translateX: pose.x }, { translateY: pose.y }, { rotate: `${pose.rotation}deg` }, { scale: pose.scale },
      ],
    };
  });

  return (
    <Animated.View style={[styles.tile, {
      width: cardWidth, height: cardHeight, left: (panelWidth - cardWidth) / 2, top: (height - cardHeight) / 2 - top, zIndex: index + 1,
    }, hot]}>
      <WorkoutCardBody kind={kind} story={story} width={cardWidth} height={cardHeight} />
    </Animated.View>
  );
}

export function YearlyWorkoutStories({ stage, story }: { stage: JournalStage; story: WorkoutStory }) {
  const { clock, width, height } = stage;
  const layout = workoutCardLayout(width, height, story.cards.length);
  const { left, top, panelWidth, panelHeight, galleryTop, previewHeight } = layout;
  const previewing = useDerivedValue(() => clock.value < STORY.firstFocus);
  const viewport = useAnimatedStyle(() => ({ overflow: previewing.value ? 'hidden' as const : 'visible' as const }));
  const coverFrame = useDerivedValue(() => Math.min(STORY.focusFrames, Math.max(0, clock.value - STORY.firstFocus)));
  const cover = useAnimatedStyle(() => {
    const elapsed = coverFrame.value;
    const progress = workoutCoverProgress(elapsed);
    const restX = -(story.cards.length - 1) * layout.previewWidth * 0.53;
    const restY = top + galleryTop - panelHeight * workoutChatScroll(STORY.firstFocus) + previewHeight / 2 - height / 2;
    return {
      opacity: keys(elapsed, [0, 2, 5, 9, 13, 18], [0, 0.48, 1, 1, 0.55, 0]),
      transform: [
        { translateX: restX * (1 - progress) }, { translateY: restY * (1 - progress) },
        { scale: 0.14 + 0.86 * progress },
      ],
    };
  });
  const response = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, J.response, 1114) * (1 - ramp(clock.value, J.title, J.title + 5)),
    transform: [{ translateY: -panelHeight * workoutChatScroll(clock.value) }],
  }));
  return (
    <Animated.View style={[styles.viewport, { left, top, width: panelWidth, height: panelHeight }, viewport]} pointerEvents="none">
      <Animated.View style={[styles.cover, { left: -left, top: -top, width, height, backgroundColor: COLORS[story.cards[0]] }, cover]} />
      {story.cards.map((kind, index) => <WorkoutStoryTile key={kind} stage={stage} story={story} kind={kind} index={index} layout={layout} />)}
      <Animated.Text style={[styles.response, { left: panelWidth * 0.064, width: panelWidth * 0.872, top: galleryTop + previewHeight + panelWidth * 0.055 }, response]}>
        Here’s what stood out in your workouts this year.
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  viewport: { position: 'absolute' },
  cover: { position: 'absolute' },
  tile: { position: 'absolute', borderRadius: 23, elevation: 3, backgroundColor: '#FFFFFF' },
  card: { flex: 1, borderRadius: 23, borderWidth: 1, borderColor: '#FFFFFF', gap: 10, overflow: 'hidden' },
  title: { ...insightsText('bold'), color: '#202B39', includeFontPadding: false },
  hero: { ...insightsText('bold'), letterSpacing: -1.9, color: '#213856', includeFontPadding: false },
  unit: { fontSize: 20, letterSpacing: 0 },
  label: { ...insightsText('medium'), fontSize: 13, color: '#485568', includeFontPadding: false },
  body: { ...insightsText(), fontSize: 14, color: '#354657', lineHeight: 19, includeFontPadding: false },
  volumeArt: { alignItems: 'center', justifyContent: 'center', gap: 3, flexShrink: 1 },
  illustration: { alignItems: 'center', justifyContent: 'center' },
  artBackdrop: { position: 'absolute', borderRadius: 75, backgroundColor: '#FBDDAA', transform: [{ rotate: '-9deg' }] },
  comparison: { ...insightsText('bold'), textAlign: 'center', fontSize: 17, color: '#213856' },
  comparisonUnit: { ...insightsText(), textAlign: 'center', fontSize: 10, color: '#59616B' },
  volumeChart: { marginTop: 'auto', gap: 5 },
  plot: { flexDirection: 'row', gap: 8, paddingBottom: 15 },
  scale: { justifyContent: 'space-between', alignItems: 'flex-end' },
  series: { flex: 1 },
  grid: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  gridLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#A3B7DA' },
  bars: { flexDirection: 'row', gap: 3 },
  month: { flex: 1, alignItems: 'stretch' },
  barTrack: { justifyContent: 'flex-end' },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: '#92ACD9' },
  peak: { backgroundColor: '#294E9A' },
  axis: { ...insightsText('medium'), textAlign: 'center', fontSize: 10, color: '#445672' },
  monthLabel: { position: 'absolute', top: '100%', marginTop: 4, width: 26, alignSelf: 'center', ...insightsText('medium'), textAlign: 'center', fontSize: 9, color: '#445672' },
  volumePeak: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#A3B7DA', paddingTop: 8, gap: 3 },
  peakValue: { ...insightsText('bold'), fontSize: 15, color: '#244A91', includeFontPadding: false },
  metrics: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: '#FFFFFFA8', gap: 4 },
  liftPanel: { padding: 15, gap: 5, backgroundColor: '#223C68', borderRadius: 15 },
  liftLabel: { ...insightsText('semibold'), fontSize: 12, color: '#DAE7FF' },
  liftName: { ...insightsText('bold'), fontSize: 23, color: '#FFFFFF' },
  liftBody: { ...insightsText(), fontSize: 13, color: '#EDF4FF' },
  ranking: { gap: 5 },
  rankLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rankName: { flex: 1 },
  rankTrack: { backgroundColor: '#CBD8EC', height: 5, borderRadius: 3, overflow: 'hidden' },
  rankFill: { height: '100%', backgroundColor: '#5076AB' },
  exercise: { borderRadius: 13, backgroundColor: '#FFFFFFB0', padding: 12, gap: 5, marginTop: 10 },
  exerciseName: { ...insightsText('bold'), fontSize: 21, color: '#202B39', includeFontPadding: false },
  figures: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 5 },
  zoneBar: { height: 9, borderRadius: 5, flexDirection: 'row', overflow: 'hidden' },
  focusShare: { gap: 6 },
  zoneLabels: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  zoneLabel: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  response: { position: 'absolute', ...insightsText('medium'), fontSize: 13, color: '#354456', includeFontPadding: false },
});
