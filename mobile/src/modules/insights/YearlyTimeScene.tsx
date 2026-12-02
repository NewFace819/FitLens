import React from 'react';
import { Canvas, Circle, Path } from '@shopify/react-native-skia';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { insightsRounded, insightsText } from './insights-fonts';
import { formatCompactDuration, MONTH_NAMES } from './monthly-recap-model';
import { YEARLY_TIME_CUE, yearlyExitProgress, type summarizeYearlyActivity } from './yearly-activity-chapters';
import { easeOut, keys, ramp, smooth } from './yearly-intro-motion';
import { photoCoverBounds } from './yearly-moments-motion';
import { YearlyRecapPaper } from './YearlyRecapPaper';

type Summary = ReturnType<typeof summarizeYearlyActivity>;
type Clock = SharedValue<number>;
type Stage = { clock: Clock; width: number; height: number; unit: number };
type TimeItem = Summary['timeItems'][number];
const INK = '#202124';
const MUTED = '#525F61';
const CHART_START = 746;
const CHART_END = 781;
const ROW_HEIGHT = 23;

function shortDuration(seconds: number) {
  return seconds < 60 ? '<1m' : formatCompactDuration(seconds);
}

function DonutSlice({ clock, start, end, size, color }: {
  clock: Clock; start: number; end: number; size: number; color: string;
}) {
  const center = size / 2;
  const radius = size * 0.365;
  const coordinate = (fraction: number) => {
    const angle = fraction * Math.PI * 2 - Math.PI / 2;
    return [center + radius * Math.cos(angle), center + radius * Math.sin(angle)].join(' ');
  };
  const path = [
    'M ' + coordinate(start),
    `A ${radius} ${radius} 0 0 1 ` + coordinate((start + end) / 2),
    `A ${radius} ${radius} 0 0 1 ` + coordinate(end),
  ].join(' ');
  const progress = useDerivedValue(() => {
    const sweep = smooth(ramp(clock.value, CHART_START, CHART_END));
    return ramp(sweep, start, end);
  });
  return <Path path={path} color={color} style="stroke" strokeWidth={size * 0.21} end={progress} />;
}

function TimeDonut({ clock, items, duration, size }: {
  clock: Clock; items: TimeItem[]; duration: number; size: number;
}) {
  let elapsed = 0;
  return (
    <Canvas style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no">
      <Circle cx={size / 2} cy={size / 2} r={size * 0.365} color="#F0EEEB" style="stroke" strokeWidth={size * 0.21} />
      {items.map(item => {
        const start = elapsed / duration;
        elapsed += item.seconds;
        return (
          <DonutSlice
            key={item.kind} clock={clock} size={size} color={item.color}
            start={Math.min(1, start)} end={Math.min(1, elapsed / duration)}
          />
        );
      })}
    </Canvas>
  );
}

function TimeLegendRow({ clock, item, index, height }: { clock: Clock; item: TimeItem; index: number; height: number }) {
  const motion = useAnimatedStyle(() => {
    const progress = easeOut(ramp(clock.value, CHART_START + 4 + index * 4, CHART_START + 14 + index * 4));
    return { opacity: progress, transform: [{ translateX: 12 * (1 - progress) }] };
  });
  return (
    <Animated.View style={[styles.legendRow, { height }, motion]}>
      <View style={[styles.dot, { backgroundColor: item.color }]} />
      <Text style={styles.activity} numberOfLines={1}>{item.label}</Text>
      <Text style={styles.duration}>{shortDuration(item.seconds)}</Text>
    </Animated.View>
  );
}

function PeakPhoto({ moment, width, height }: {
  moment: NonNullable<Summary['peakPhoto']>; width: number; height: number;
}) {
  const source = moment.photo ? Image.resolveAssetSource(moment.photo) : undefined;
  const crop = source?.width && source.height
    ? photoCoverBounds(width, height, source.width, source.height, moment.photoFocusY)
    : null;
  return (
    <View style={[styles.photo, { width, height }]}>
      <Image
        source={moment.photo}
        accessibilityLabel={moment.title}
        style={crop ?? StyleSheet.absoluteFill}
        resizeMode={crop ? 'stretch' : 'cover'}
        fadeDuration={0}
      />
    </View>
  );
}

function PeakMonthCard({ stage, month, duration, photo, width, height, photoHeight, distanceToBottom }: {
  stage: Stage; month: string; duration: number; photo: Summary['peakPhoto'];
  width: number; height: number; photoHeight: number; distanceToBottom: number;
}) {
  const { clock, height: stageHeight } = stage;
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const rise = keys(frame, [720, 722, 724, 726, 728, 732], [1, 0.74, 0.43, 0.15, 0.023, 0]);
    const slide = keys(frame, [720, 724, 727, 730, 735, 741, 745], [-0.28, -0.27, -0.16, -0.11, -0.055, -0.013, 0]);
    const settle = easeOut(ramp(frame, 723, 745));
    const exit = yearlyExitProgress(frame, YEARLY_TIME_CUE.hold + 6, YEARLY_TIME_CUE.end);
    return {
      opacity: Number(frame >= 720),
      transform: [
        { translateX: width * slide },
        { translateY: distanceToBottom * rise - stageHeight * exit },
        { rotate: `${4.5 * settle}deg` },
        { scale: 1.09 - 0.09 * settle },
      ],
    };
  });
  const heading = useAnimatedStyle(() => {
    const enter = easeOut(ramp(clock.value, 757, 766));
    return { opacity: enter, transform: [{ translateY: 14 * (1 - enter) }] };
  });
  const metric = useAnimatedStyle(() => {
    const enter = easeOut(ramp(clock.value, 761, 770));
    return { opacity: enter, transform: [{ translateY: 14 * (1 - enter) }] };
  });
  return (
    <Animated.View style={[styles.monthCard, { width, height }, motion]}>
      <YearlyRecapPaper width={width} height={height} photograph={!!photo} />
      {photo && <PeakPhoto moment={photo} width={width - 16} height={photoHeight} />}
      <View style={styles.month}>
        <Animated.Text numberOfLines={1} style={[styles.label, heading]}>Most active month</Animated.Text>
        <Animated.View style={[styles.monthValue, metric]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.monthName}>{month}</Text>
          <Text style={styles.monthDuration}>{shortDuration(duration)}</Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

export function YearlyTimeScene({ stage, summary }: { stage: Stage; summary: Summary }) {
  const { clock, width, height, unit } = stage;
  const wide = width > height;
  const sceneWidth = Math.min(unit * 0.89, 440);
  const top = Math.max(59, height * 0.13);
  const sceneHeight = Math.min(550, height - top - Math.max(96, height * 0.137));
  const totalSize = Math.min(83, sceneWidth * (wide ? 0.15 : 0.241), sceneHeight * 0.18);
  const chartSize = Math.min(sceneWidth * (wide ? 0.22 : 0.37), sceneHeight * 0.30);
  const legendHeight = Math.min(ROW_HEIGHT, Math.max(16, sceneHeight * 0.048));
  const monthWidth = Math.min(sceneWidth * (wide ? 0.37 : 0.68), 290);
  const photoHeight = summary.peakPhoto ? Math.min(monthWidth * 0.59, sceneHeight * 0.29) : 0;
  const monthHeight = photoHeight + 62;
  const monthTop = top + (sceneHeight - monthHeight) * (wide ? 0.5 : 1);
  const metricsHeight = wide ? sceneHeight : sceneHeight - monthHeight - Math.min(42, sceneHeight * 0.08);
  const showKcal = !summary.showEnergy && summary.kcal > 0;
  const parts = shortDuration(summary.duration).split(' ');

  const visibility = useAnimatedStyle(() => ({ opacity: Number(clock.value >= 720) }));
  const readout = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, 727.5, 733),
    transform: [
      { translateX: width * keys(clock.value, [728, 730, 734, 738, 744], [-0.43, -0.28, -0.15, -0.065, 0]) },
      { translateY: -height * yearlyExitProgress(clock.value, YEARLY_TIME_CUE.hold + 1, YEARLY_TIME_CUE.end - 5) },
    ],
  }));
  const to = useAnimatedStyle(() => {
    const frame = clock.value;
    const progress = ramp(frame, 749, 757);
    return {
      opacity: 1 - progress ** 2,
      transform: [{ translateY: -28 * progress ** 2.5 }],
    };
  });
  const timeActive = useAnimatedStyle(() => {
    const enter = easeOut(ramp(clock.value, 757, 765));
    return { opacity: enter, transform: [{ translateY: 14 * (1 - enter) }] };
  });
  const chart = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, CHART_START - 1, CHART_START + 5),
    transform: [{ translateY: -height * yearlyExitProgress(clock.value, YEARLY_TIME_CUE.hold + 3, YEARLY_TIME_CUE.end - 2) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.scene, wide && styles.wide, { width: sceneWidth, height: sceneHeight, top, left: (width - sceneWidth) / 2 }, visibility]}>
      <View style={[styles.metrics, wide && styles.wideMetrics, { height: metricsHeight }]}>
        <Animated.View style={readout}>
          <View style={styles.labelSlot}>
            <Animated.Text style={[styles.heroLabel, styles.swapLabel, to]}>to</Animated.Text>
            <Animated.Text style={[styles.heroLabel, styles.swapLabel, timeActive]}>Time active</Animated.Text>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.64} style={[styles.total, { fontSize: totalSize }]}>
            {parts.map((part, index) => (
              <Text key={part}>
                {index > 0 ? ' ' : ''}{part.slice(0, -1)}<Text style={{ fontSize: totalSize * 0.58 }}>{part.slice(-1)}</Text>
              </Text>
            ))}
          </Text>
        </Animated.View>
        <Animated.View style={chart}>
          <View style={styles.chart}>
            <TimeDonut clock={clock} items={summary.timeItems} duration={summary.duration} size={chartSize} />
            <View style={styles.legend}>
              {summary.timeItems.map((item, index) => (
                <TimeLegendRow key={item.kind} clock={clock} item={item} index={index} height={legendHeight} />
              ))}
            </View>
          </View>
          {showKcal && <Text style={styles.calories}>{summary.kcal.toLocaleString('en-US')} estimated kcal</Text>}
        </Animated.View>
      </View>
      <PeakMonthCard
        stage={stage}
        month={MONTH_NAMES[summary.peak]}
        duration={summary.months[summary.peak]}
        photo={summary.peakPhoto}
        width={monthWidth}
        height={monthHeight}
        photoHeight={photoHeight}
        distanceToBottom={height - monthTop}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: { position: 'absolute', justifyContent: 'space-between' },
  wide: { flexDirection: 'row', alignItems: 'center' },
  metrics: { justifyContent: 'space-between' },
  wideMetrics: { flex: 1, justifyContent: 'space-evenly' },
  labelSlot: { height: 22, overflow: 'hidden' },
  swapLabel: { position: 'absolute', left: 0, top: 2 },
  label: { ...insightsText('medium'), fontSize: 12, color: MUTED, includeFontPadding: false },
  heroLabel: { ...insightsText('medium'), fontSize: 15, color: MUTED, includeFontPadding: false },
  total: { ...insightsRounded('bold'), color: INK, includeFontPadding: false, letterSpacing: -2.6 },
  monthCard: { alignSelf: 'center', marginLeft: 17, padding: 8, borderRadius: 12, backgroundColor: '#FDFBF7', elevation: 3 },
  photo: { borderRadius: 6, overflow: 'hidden' },
  month: { flex: 1, justifyContent: 'center', paddingHorizontal: 4, gap: 4, overflow: 'hidden' },
  monthValue: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  monthName: { flexShrink: 1, ...insightsRounded('bold'), fontSize: 21, color: INK, includeFontPadding: false },
  monthDuration: { ...insightsRounded('semibold'), fontSize: 16, color: INK, includeFontPadding: false },
  chart: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legend: { flex: 1 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  activity: { flex: 1, ...insightsText('medium'), fontSize: 12, color: MUTED, includeFontPadding: false },
  duration: { ...insightsRounded('bold'), fontSize: 13, color: INK, includeFontPadding: false },
  calories: { ...insightsText('medium'), marginTop: 8, color: MUTED, fontSize: 11, includeFontPadding: false },
});
