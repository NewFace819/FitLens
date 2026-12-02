import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { insightsText } from './insights-fonts';
import { formatCompactDuration } from './monthly-recap-model';
import { YearlyRecapScene } from './YearlyRecapScene';
import { YEARLY_ACTIVITY_CUES as CUES, yearlyExitProgress, type summarizeYearlyActivity } from './yearly-activity-chapters';
import { easeOut, ramp, smooth } from './yearly-intro-motion';

type Summary = ReturnType<typeof summarizeYearlyActivity>;
type Clock = SharedValue<number>;
type Stage = { clock: Clock; width: number; height: number; unit: number };
type Cue = typeof CUES[keyof typeof CUES];
const INK = '#243544';
const BLUE = '#386489';
const WARM = '#A55040';
const MUTED = '#546675';

function SceneCopy({ stage, cue, side, delay, children }: {
  stage: Stage; cue: Cue; side: -1 | 1; delay: number; children: React.ReactNode;
}) {
  const { clock, width, height } = stage;
  const dismissLeft = side === 1;
  const motion = useAnimatedStyle(() => {
    const frame = clock.value;
    const start = cue.start + delay;
    const enter = easeOut(ramp(frame, start, start + 8));
    const exit = yearlyExitProgress(frame, cue.hold + (dismissLeft ? 1 : 5), cue.end);
    return {
      opacity: ramp(frame, start, start + 4) * (1 - ramp(exit, 0.84, 1)),
      transform: [
        { translateX: -side * width * 0.07 * (1 - enter) - (dismissLeft ? width * exit : 0) },
        { translateY: height * (0.09 * (1 - enter) - (dismissLeft ? 0 : exit)) },
        { skewX: `${side === -1 ? -3 : 6}deg` },
      ],
    };
  });
  return <Animated.View style={motion}>{children}</Animated.View>;
}

function Scene({ stage, cue, side, heading, detail, graphic, note }: {
  stage: Stage; cue: Cue; side: -1 | 1; heading: React.ReactNode; detail: React.ReactNode;
  graphic: (width: number) => React.ReactNode;
  note: string;
}) {
  const { clock, width, height, unit } = stage;
  const wide = width > height;
  const sceneWidth = Math.min(width * 0.89, unit * 0.9, 520);
  const panelWidth = wide ? sceneWidth * 0.50 : Math.min(sceneWidth * 0.86, height * 0.39);
  const left = (width - sceneWidth) / 2;
  const headingDelay = side === -1 ? 4 : 2;
  const dismissLeft = side === 1;
  const visual = useAnimatedStyle(() => {
    const frame = clock.value;
    const enter = easeOut(ramp(frame, cue.start, cue.start + 13));
    const remaining = 1 - enter;
    const exit = yearlyExitProgress(frame, cue.hold + (dismissLeft ? 3 : 1), cue.end - 2);
    return {
      opacity: ramp(frame, cue.start, cue.start + 2) * (1 - ramp(exit, 0.88, 1)),
      transform: [
        { translateX: side * width * 0.94 * remaining - (dismissLeft ? width * exit : 0) },
        { translateY: height * ((dismissLeft ? 0.28 : 0.19) * remaining - (dismissLeft ? 0 : exit)) },
        { perspective: 720 },
        { rotateY: `${side * (5 + (dismissLeft ? 21 : 12) * remaining)}deg` },
        { rotateZ: `${side * (6 + (dismissLeft ? 13 : 4) * remaining)}deg` },
        { scale: 1 + 0.21 * remaining },
      ],
    };
  });
  return (
    <>
      <Animated.View style={[styles.graphic, {
        width: panelWidth,
        left: side === -1 ? left : width - left - panelWidth,
        top: height * (wide ? 0.19 : 0.36),
      }, visual]}>
        {graphic(panelWidth)}
      </Animated.View>
      <View style={[styles.copy, {
        width: wide ? sceneWidth - panelWidth - 22 : sceneWidth * 0.92,
        left: side === 1 ? left : left + (wide ? panelWidth + 22 : sceneWidth * 0.08),
        top: height * (wide ? 0.32 : 0.16),
      }]}>
        <SceneCopy stage={stage} cue={cue} side={side} delay={headingDelay}>{heading}</SceneCopy>
        <SceneCopy stage={stage} cue={cue} side={side} delay={headingDelay + 4}>{detail}</SceneCopy>
      </View>
      <View style={[styles.copy, {
        width: wide ? sceneWidth - panelWidth - 22 : sceneWidth * 0.91,
        left: side === 1 ? left : left + (wide ? panelWidth + 22 : sceneWidth * 0.09),
        top: height * (wide ? 0.62 : 0.76),
      }]}>
        <SceneCopy stage={stage} cue={cue} side={side} delay={headingDelay + 10}>
          <Text style={styles.note}>{note}</Text>
        </SceneCopy>
      </View>
    </>
  );
}

function Metric({ value, unit, size, alignRight }: { value: string; unit: string; size: number; alignRight: boolean }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.metric, { fontSize: size }, alignRight && styles.alignRight]}>
      {value}<Text style={{ fontSize: size * 0.41 }}>{' '}{unit}</Text>
    </Text>
  );
}

function Column({ clock, value, max, label, primary, scale, start, index }: {
  clock: Clock; value: number; max: number; label: string; primary: boolean; scale: number; start: number; index: number;
}) {
  const extent = value / Math.max(1, max) * scale;
  const fill = useAnimatedStyle(() => ({ transform: [
    { scaleY: smooth(ramp(clock.value, start + index, start + index + 13)) },
  ] }));
  return (
    <View style={styles.column}>
      <View style={[styles.columnTrack, { height: scale }]}>
        <Animated.View style={[styles.columnBar, { height: extent }, primary && styles.peak, fill]} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.axisLabel, primary && styles.peakLabel]}>{label}</Text>
    </View>
  );
}

function EnergyScene({ stage, summary }: { stage: Stage; summary: Summary }) {
  const { width, height, unit } = stage;
  const portrait = height >= width;
  const titleSize = portrait ? Math.min(52, unit * 0.114, height * 0.077) : Math.min(37, unit * 0.087);
  const total = summary.energyItems.reduce((sum, item) => sum + item.kcal, 0);
  const leader = summary.energyItems[0];
  const entries = summary.energyItems.slice(0, 3).map(({ label, kcal, color }) => ({ label, kcal, color }));
  const rest = total - entries.reduce((sum, item) => sum + item.kcal, 0);
  if (rest > 0) entries.push({ label: 'Other activities', kcal: rest, color: '#B3A9A0' });
  const perimeter = Math.PI * 76;
  let offset = 0;
  const slices = entries.map(item => {
    const start = offset;
    const length = perimeter * item.kcal / Math.max(1, total);
    offset += length;
    return { ...item, start, length };
  });
  return (
    <Scene stage={stage} cue={CUES.energy} side={-1}
      heading={<Text numberOfLines={2} adjustsFontSizeToFit style={[styles.title, { fontSize: titleSize }, portrait && styles.alignRight]}>Active calories</Text>}
      detail={<>
        <Metric value={summary.kcal.toLocaleString('en-US')} unit="kcal" size={portrait ? titleSize : Math.min(36, unit * 0.089)} alignRight={portrait} />
        <Text style={[styles.small, portrait && styles.alignRight]}>Estimated</Text>
      </>}
      note={leader
        ? leader.label + ' accounted for ' + Math.round(100 * leader.kcal / total) + '% of your estimated active energy. Here’s how the rest adds up.'
        : 'An estimate of the energy you used during your recorded activities.'}
      graphic={w => {
        const size = Math.min(w * 0.45, height * 0.18);
        return (
          <View style={[styles.energyCard, { padding: w * 0.065, gap: w * 0.045 }]}>
            <Svg width={size} height={size} viewBox="0 0 100 100">
              <Circle cx="50" cy="50" r="38" fill="none" stroke="#E9DED0" strokeWidth="16" />
              {slices.map(item => (
                <Circle key={item.label} cx="50" cy="50" r="38" rotation="-90" origin="50, 50"
                  fill="none" stroke={item.color} strokeWidth="16"
                  strokeDasharray={[Math.max(0, item.length - (slices.length > 1 ? 2.4 : 0)), perimeter]}
                  strokeDashoffset={-item.start} />
              ))}
            </Svg>
            <View style={styles.energyLegend}>
              {entries.map(item => (
                <View key={item.label} style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                  <View style={styles.legendValue}>
                    <Text style={styles.detail}>{item.label}</Text>
                    <Text style={styles.small}>{item.kcal.toLocaleString('en-US')} kcal</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        );
      }}
    />
  );
}

function SeasonScene({ stage, summary }: { stage: Stage; summary: Summary }) {
  const { clock, height, width, unit } = stage;
  const portrait = height >= width;
  const titleSize = portrait ? Math.min(52, unit * 0.12, height * 0.077) : Math.min(37, unit * 0.085);
  const quarterPeak = Math.max(...summary.quarters);
  const peak = summary.quarters.indexOf(quarterPeak);
  const quarter = ['January to March', 'April to June', 'July to September', 'October to December'][peak];
  return (
    <Scene stage={stage} cue={CUES.places} side={1}
      note={quarter + ' was one of the most active parts of your year, with ' + formatCompactDuration(quarterPeak) + ' of movement.'}
      heading={<Text numberOfLines={2} adjustsFontSizeToFit style={[styles.title, { fontSize: titleSize }]}>Time by season</Text>}
      detail={<Text style={[styles.subtitle, portrait && styles.largeSubtitle]}>{formatCompactDuration(summary.duration)}</Text>}
      graphic={w => (
        <View style={[styles.seasonCard, { padding: w * 0.07 }]}>
          <View style={styles.columns}>
            {summary.quarters.map((value, index) => (
              <Column key={index} clock={clock} value={value} max={quarterPeak}
                label={['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][index]} primary={value === quarterPeak}
                scale={w * 0.64} start={880} index={index * 2} />
            ))}
          </View>
        </View>
      )}
    />
  );
}

export function YearlyActivityScenes({ stage, summary }: { stage: Stage; summary: Summary }) {
  return (
    <>
      {summary.showEnergy && summary.kcal > 0 && (
        <YearlyRecapScene clock={stage.clock} start={CUES.energy.start} end={CUES.energy.end} prepareFrames={32}>
          <EnergyScene stage={stage} summary={summary} />
        </YearlyRecapScene>
      )}
      {summary.showPlaces && (
        <YearlyRecapScene clock={stage.clock} start={CUES.places.start} end={CUES.places.end} prepareFrames={36}>
          <SeasonScene stage={stage} summary={summary} />
        </YearlyRecapScene>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  graphic: { position: 'absolute', borderRadius: 14, backgroundColor: '#FFFFFF', elevation: 3 },
  copy: { position: 'absolute', gap: 7 },
  energyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF6EB', borderColor: '#E4D4C6', borderWidth: 1, borderRadius: 14 },
  seasonCard: { backgroundColor: '#EDF5F7', borderColor: '#D4E3E9', borderWidth: 1, borderRadius: 14 },
  metric: { ...insightsText('bold'), includeFontPadding: false, color: WARM, letterSpacing: -1.3 },
  alignRight: { textAlign: 'right' },
  title: { ...insightsText('bold'), includeFontPadding: false, color: INK, letterSpacing: -0.8 },
  subtitle: { ...insightsText('semibold'), fontSize: 14, color: BLUE, marginBottom: 4, includeFontPadding: false },
  largeSubtitle: { fontSize: 18 },
  small: { ...insightsText('regular'), fontSize: 11, color: MUTED, marginTop: 2, includeFontPadding: false },
  detail: { ...insightsText('semibold'), color: INK, includeFontPadding: false },
  note: { ...insightsText('regular'), fontSize: 15, lineHeight: 21, color: INK },
  energyLegend: { flex: 1, gap: 7 },
  legendRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  legendDot: { width: 7, height: 7, borderRadius: 4, marginTop: 4 },
  legendValue: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center' },
  columnTrack: { width: '100%', justifyContent: 'flex-end', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#B7C6CF' },
  columnBar: { width: '55%', backgroundColor: '#91ADBC', transformOrigin: 'center bottom', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  peak: { backgroundColor: BLUE },
  axisLabel: { ...insightsText('medium'), color: MUTED, fontSize: 9, marginTop: 6, includeFontPadding: false },
  peakLabel: { color: BLUE },
});
