import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { insightsText } from './insights-fonts';
import { formatCompactDuration, MONTH_SHORT } from './monthly-recap-model';
import { MomentPhoto, type JournalStage } from './YearlyRecapJournal';
import { YearlyRecapScene } from './YearlyRecapScene';
import { ramp } from './yearly-intro-motion';
import {
  MILESTONES, milestoneCardPose, milestoneHold, milestoneLayout,
} from './yearly-milestone-motion';
import { describeMilestone, type YearMilestone } from './yearly-milestones';

export function milestoneDetail({ moment, metric }: YearMilestone) {
  const month = Number(moment.date.slice(5, 7));
  const day = Number(moment.date.slice(8, 10));
  const date = MONTH_SHORT[month - 1] && day ? MONTH_SHORT[month - 1] + ' ' + day : moment.date;
  const value = metric ?? (moment.duration > 0 ? formatCompactDuration(moment.duration) : '');
  return value ? date + ' · ' + value : date;
}

function MilestoneCard({ stage, milestone, index, count }: {
  stage: JournalStage;
  milestone: YearMilestone;
  index: number;
  count: number;
}) {
  const { clock, width, height, unit } = stage;
  const { cardWidth, cardHeight, cardTop, coverWidth, coverY } = milestoneLayout(width, height, unit);
  const final = index === count - 1;
  const start = index ? milestoneHold(index - 1) - MILESTONES.peek : MILESTONES.cover;
  const end = milestoneHold(index) + (final ? MILESTONES.exit : MILESTONES.next);
  const frame = useDerivedValue(() => Math.min(end, Math.max(start, clock.value)));
  const pose = useDerivedValue(() =>
    milestoneCardPose(frame.value, index, final, width, height, coverWidth / cardWidth, coverY),
  );
  const coverAspect = cardWidth * 1.34 / cardHeight;
  const motion = useAnimatedStyle(() => ({
    opacity: (index ? 1 : Number(clock.value >= MILESTONES.cover)) * pose.value.opacity,
    zIndex: pose.value.zIndex,
    transform: [
      { translateX: pose.value.x }, { translateY: pose.value.y },
      { scale: pose.value.scale },
      { scaleY: index ? 1 : coverAspect + (1 - coverAspect) * ramp(frame.value, 0, MILESTONES.open) },
      { rotate: pose.value.tilt + 'deg' },
    ],
  }));
  const caption = useAnimatedStyle(() => ({ opacity: pose.value.caption }));
  return (
    <Animated.View style={[
      styles.card,
      { width: cardWidth, height: cardHeight, top: cardTop, left: (width - cardWidth) / 2, borderRadius: cardWidth * 0.05 },
      motion,
    ]}>
      <MomentPhoto style={StyleSheet.absoluteFill} moment={milestone.moment} />
      <Animated.View style={[styles.caption, { minHeight: cardHeight * 0.32 }, caption]}>
        <View style={styles.captionTop}>
          <Text style={styles.label}>{milestone.label}</Text>
          <Text style={styles.detail}>{index + 1} / {count}</Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>{milestone.moment.title}</Text>
        <Text style={styles.detail}>{milestoneDetail(milestone)}</Text>
        <Text style={styles.description}>{describeMilestone(milestone)}</Text>
      </Animated.View>
    </Animated.View>
  );
}

export function YearlyRecapMilestones({ stage, milestones }: {
  stage: JournalStage;
  milestones: YearMilestone[];
}) {
  const backdropOpacity = useDerivedValue(() => ramp(stage.clock.value, 5, 8));
  const backdrop = useAnimatedStyle(() => ({ opacity: backdropOpacity.value }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
      {milestones.map((milestone, index) => (
        <YearlyRecapScene
          key={milestone.moment.date + '/' + milestone.moment.id}
          clock={stage.clock}
          start={index ? milestoneHold(index - 1) - MILESTONES.peek : MILESTONES.cover}
          end={milestoneHold(index) + (index === milestones.length - 1 ? MILESTONES.exit : MILESTONES.next)}
          prepareFrames={11}
        >
          <MilestoneCard stage={stage} milestone={milestone} index={index} count={milestones.length} />
        </YearlyRecapScene>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: '#FFFFFF' },
  card: { position: 'absolute', overflow: 'hidden', backgroundColor: '#FFFFFF' },
  caption: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 15, gap: 4, backgroundColor: '#FFFFFF' },
  captionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  label: { ...insightsText('semibold'), color: '#266344', fontSize: 12, flexShrink: 1 },
  title: { ...insightsText('bold'), color: '#202C26', fontSize: 22 },
  detail: { ...insightsText('medium'), color: '#475B50', fontSize: 12 },
  description: { ...insightsText('regular'), color: '#31483D', fontSize: 13, lineHeight: 18, marginTop: 4 },
});
