import React from 'react';
import { Canvas, Circle, Path } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { buildClockwiseStadiumPath } from './distance-stadium';
import { insightsText } from './insights-fonts';
import { MONTH_SHORT } from './monthly-recap-model';
import { annualStoryReveal, annualTrackFill } from './yearly-moments-motion';
import type { AnnualMovementStory } from './yearly-moments';

type Distance = Extract<AnnualMovementStory, { kind: 'distance' }>;
type Elevation = Extract<AnnualMovementStory, { kind: 'elevation' }>;

const PAPER = '#FFFDF7';
const INK = '#20362D';
const MUTED = '#4D6257';
const ASCENT = '#26674D';

const distanceText = (km: number) =>
  km < 0.1 ? '<0.1' : km.toLocaleString('en-US', { maximumFractionDigits: km < 100 ? 1 : 0 });
const elevationText = (meters: number) =>
  meters < 1 ? '<1' : meters.toLocaleString('en-US', { maximumFractionDigits: 0 });

function TrackLane({ clock, path, stroke, color, share, lane, largestShare }: {
  clock: SharedValue<number>; path: string; stroke: number; color: string; share: number; lane: number; largestShare: number;
}) {
  const end = useDerivedValue(() => annualTrackFill(clock.value, share, lane, largestShare));
  return (
    <>
      <Path path={path} color="#E8E7E0" style="stroke" strokeWidth={stroke} />
      <Path path={path} color={color} style="stroke" strokeWidth={stroke} strokeCap="round" end={end} />
    </>
  );
}

function DistanceTrack({ story, clock, width, height }: {
  story: Distance; clock: SharedValue<number>; width: number; height: number;
}) {
  const stroke = Math.min(13, height / (story.lanes.length * 2.7));
  const outer = height * 0.5 - stroke / 2 - 2;
  const straight = width * 0.5 - height / 2;
  const pitch = stroke * 1.32;
  const largestShare = Math.max(...story.lanes.map(lane => lane.km)) / story.total;
  return (
    <>
      <Canvas pointerEvents="none" style={{ width, height }}>
        {story.lanes.map((lane, index) => (
          <TrackLane key={lane.key} clock={clock}
            path={buildClockwiseStadiumPath(width / 2, height / 2, straight, outer - index * pitch)}
            stroke={stroke} color={lane.color} lane={index} share={lane.km / story.total} largestShare={largestShare} />
        ))}
      </Canvas>
      <View style={styles.legend}>
        {story.lanes.map(lane => (
          <View key={lane.key} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: lane.color }]} />
            <View style={styles.legendCopy}>
              <Text numberOfLines={1} style={styles.activity}>{lane.label}</Text>
              <Text style={styles.legendValue}>{distanceText(lane.km)} km</Text>
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

function ElevationRidge({ story, width, height }: { story: Elevation; width: number; height: number }) {
  const top = Math.max(...story.months);
  const index = story.months.indexOf(top);
  const baseline = height - 5;
  const point = (value: number, month: number) => ({
    x: (month + 0.5) * (width / 12),
    y: baseline - (value / top) * (height - 16),
  });
  const peak = point(top, index);
  const ridge = 'M0 ' + baseline + ' ' + story.months.map((value, month) => {
    const { x, y } = point(value, month);
    return 'L' + x + ' ' + y;
  }).join(' ') + ' L' + width + ' ' + baseline;
  return (
    <>
      <Canvas pointerEvents="none" style={{ width, height }}>
        <Path path={'M0 ' + height * 0.5 + ' H' + width} color="#D3E3D8" style="stroke" strokeWidth={1} />
        <Path path={ridge + ' Z'} color="#C3DECA" />
        <Path path={ridge} color={ASCENT} style="stroke" strokeWidth={2.4} strokeJoin="round" />
        <Circle cx={peak.x} cy={peak.y} r={3.6} color={ASCENT} />
      </Canvas>
      <View style={styles.months}>
        {['Jan', 'Apr', 'Jul', 'Oct', 'Dec'].map(month => (
          <Text key={month} style={styles.activity}>{month}</Text>
        ))}
      </View>
      <View style={styles.peak}>
        <Text style={styles.activity}>Most climbing in {MONTH_SHORT[index]}</Text>
        <Text style={styles.legendValue}>{elevationText(top)} m</Text>
      </View>
    </>
  );
}

export function YearlyAnnualStoryCard({ story, clock, index, count, width, height }: {
  story: AnnualMovementStory; clock: SharedValue<number>; index: number; count: number; width: number; height: number;
}) {
  const heading = story.kind === 'distance' ? 'Distance' : 'Elevation gain';
  const subtitle = story.kind === 'distance' ? 'The ground you covered' : 'The climbing you logged';
  const value = story.kind === 'distance' ? distanceText(story.total) : elevationText(story.total);
  const unit = story.kind === 'distance' ? 'km' : 'm';
  const graphWidth = width - 34;
  const graphHeight = Math.round(Math.min(height * 0.37, graphWidth * 0.48));
  const reveal = useDerivedValue(() => annualStoryReveal(clock.value, index));
  const content = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ translateY: (1 - reveal.value) * 8 }],
  }));
  // The distance lanes remain visible before focus so the colored strokes can start from a fixed track.
  const distance = story.kind === 'distance';
  return (
    <View style={[styles.card, !distance && styles.elevation]}>
      <View style={styles.progress} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: count }, (_, bar) =>
          <View key={bar} style={[styles.progressBar, bar === index && styles.activeBar]} />)}
      </View>
      <Text style={styles.heading}>{heading}</Text>
      {distance ? (
        <>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <Text style={styles.total} adjustsFontSizeToFit numberOfLines={1}>
            {value} <Text style={styles.unit}>{unit}</Text>
          </Text>
          <View style={styles.graph}>
            <DistanceTrack story={story} clock={clock} width={graphWidth} height={graphHeight} />
          </View>
        </>
      ) : (
        <Animated.View style={content}>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <Text style={styles.total} adjustsFontSizeToFit numberOfLines={1}>
            {value} <Text style={styles.unit}>{unit}</Text>
          </Text>
          <View style={styles.graph}>
            <ElevationRidge story={story} width={graphWidth} height={graphHeight} />
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 11,
    borderRadius: 21, backgroundColor: PAPER, borderWidth: 1, borderColor: '#DEDAD0', overflow: 'hidden',
  },
  elevation: { backgroundColor: '#EDF5EC', borderColor: '#C8DFCD' },
  progress: { flexDirection: 'row', gap: 4, marginBottom: 11 },
  progressBar: { flex: 1, height: 2, borderRadius: 1, backgroundColor: '#DADFD5' },
  activeBar: { backgroundColor: '#307359' },
  heading: { ...insightsText('semibold'), color: INK, fontSize: 14, includeFontPadding: false },
  subtitle: { ...insightsText('regular'), color: MUTED, fontSize: 13, includeFontPadding: false, marginTop: 3 },
  total: { ...insightsText('bold'), color: INK, fontSize: 43, includeFontPadding: false, marginTop: 1 },
  unit: { ...insightsText('semibold'), color: MUTED, fontSize: 18 },
  graph: { marginTop: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 7, marginTop: 10 },
  legendItem: { width: '50%', flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingRight: 4 },
  dot: { width: 7, height: 7, borderRadius: 3.5, marginTop: 4 },
  legendCopy: { flex: 1 },
  activity: { ...insightsText('regular'), color: MUTED, fontSize: 11, includeFontPadding: false },
  legendValue: { ...insightsText('semibold'), color: INK, fontSize: 12, includeFontPadding: false },
  months: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 },
  peak: { marginTop: 13, gap: 3 },
});
