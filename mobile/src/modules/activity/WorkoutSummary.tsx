import React, { useContext, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Button } from '../home/primitives';
import { HeaderButton, Squircle, WorkoutGlyph } from './WorkoutCards';
import { WorkoutCheckInButton } from './WorkoutCheckInButton';
import { MapCredits, WorkoutRouteMap } from './WorkoutRouteMap';
import { WorkoutReviewFields, type ReviewFields } from './WorkoutReviewFields';
import { durationLabel, goalLabel, type Recording } from './live-workout';
import { workoutRouteGeometry } from './workout-route';

const background = '#FAFAF8';
const card = '#F0F0ED';
const ink = '#171C20';
const subtle = '#646762';
const timeColor = '#886000';
const distanceColor = '#026BB0';
const paceColor = '#007675';
const ascentColor = '#507A16';
const energyColor = '#C62D57';

function HeroFade() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="summaryFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.61" stopColor={background} stopOpacity={0} />
            <Stop offset="0.72" stopColor={background} stopOpacity={0.48} />
            <Stop offset="0.87" stopColor={background} stopOpacity={0.95} />
            <Stop offset="1" stopColor={background} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#summaryFade)" />
      </Svg>
    </View>
  );
}

function MapIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 20 20">
      <Path
        d="M2.5 5.2 7.2 3l5.5 2.2 4.8-2.2v11.8L12.7 17l-5.5-2.2L2.5 17Zm4.7-2.2v11.8m5.5-9.6V17"
        fill="none"
        stroke={ink}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function MapButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open workout map"
      onPress={onPress}
      style={styles.mapButton}
    >
      <MapIcon />
    </Pressable>
  );
}

function Metric({
  label,
  value,
  unit,
  tint,
}: {
  label: string;
  value: string;
  unit?: string;
  tint: string;
}) {
  return (
    <View style={styles.metricCell}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text
        style={[styles.metricValue, { color: tint }]}
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {value}
        {unit && <Text style={styles.metricUnit}>{unit}</Text>}
      </Text>
    </View>
  );
}

function workoutTime(ms: number) {
  const duration = durationLabel(ms);
  return duration.startsWith('00:')
    ? '0:' + duration.slice(3)
    : duration.replace(/^0/, '');
}

export function WorkoutSummary({
  state,
  photoUri,
  busy,
  fields,
  sample,
  onChange,
  onCapture,
  onClose,
  onSave,
  onDiscard,
}: {
  state: Recording;
  photoUri?: string;
  busy: boolean;
  fields: ReviewFields;
  sample?: boolean;
  onChange: (fields: ReviewFields) => Promise<void>;
  onCapture: () => void;
  onClose: () => void;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [checkInInView, setCheckInInView] = useState(false);
  const [previewLap, setPreviewLap] = useState(0);
  const viewport = useRef({
    height: 0,
    offset: 0,
    detailsY: undefined as number | undefined,
    actionsY: undefined as number | undefined,
  });
  function checkVisibility() {
    if (checkInInView || photoUri) return;
    const { height, offset, detailsY, actionsY } = viewport.current;
    if (detailsY === undefined || actionsY === undefined) return;
    const top = detailsY + actionsY - offset;
    if (top >= -12 && top + 36 <= height) setCheckInInView(true);
  }
  const { width } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext);
  const route = useMemo(
    () => (state.route ? workoutRouteGeometry(state.route) : null),
    [state.route],
  );
  const distance = state.hasFix ? (state.meters / 1000).toFixed(2) : null;
  const speed =
    state.elapsedMs > 0 ? state.meters / (state.elapsedMs / 1000) : 0;
  const secondsPerKm = speed > 0 ? Math.round(1000 / speed) : 0;
  const pace =
    secondsPerKm > 0
      ? Math.floor(secondsPerKm / 60) +
        '′' +
        String(secondsPerKm % 60).padStart(2, '0') +
        '″'
      : '—';
  const date = new Date(state.startedAt);
  const dateLine = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== new Date().getFullYear()
      ? { year: 'numeric' }
      : {}),
    ...(sample ? { timeZone: 'Asia/Ho_Chi_Minh' } : {}),
  });
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
    ...(sample ? { timeZone: 'Asia/Ho_Chi_Minh' } : {}),
  };
  const timeLine = date.toLocaleTimeString('en-US', timeOptions);
  const metadata = sample
    ? 'Hồ Xuân Hương · ' + dateLine
    : dateLine + ' · ' + timeLine;
  const goal = { type: state.goalType, value: state.goalValue };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        onLayout={({ nativeEvent: { layout } }) => {
          viewport.current.height = layout.height;
          checkVisibility();
        }}
        onScroll={
          checkInInView || photoUri
            ? undefined
            : ({ nativeEvent }) => {
                viewport.current.offset = nativeEvent.contentOffset.y;
                checkVisibility();
              }
        }
        scrollEventThrottle={48}
      >
        <View
          style={
            route
              ? [
                  styles.hero,
                  { height: Math.min(410, Math.max(284, width * 0.83)) },
                ]
              : styles.noMapHero
          }
        >
          {route && (
            <>
              <WorkoutRouteMap
                geometry={route}
                onExpand={() => setExpanded(true)}
              />
              <HeroFade />
              <MapCredits />
            </>
          )}
          <View style={styles.toolbar} pointerEvents="box-none">
            <HeaderButton
              glyph="back"
              label={sample ? 'Back to workouts' : 'Back to Home'}
              onPress={onClose}
              liveGlass={false}
              size={42}
            />
            {route && <MapButton onPress={() => setExpanded(true)} />}
          </View>
          <View style={styles.identity} pointerEvents="none">
            {!route && (
              <WorkoutGlyph name={state.kind} size={29} color="#34834B" />
            )}
            <Text style={styles.title} accessibilityRole="header">
              {state.title}
            </Text>
            <View style={styles.identityMeta}>
              {distance && (
                <Text style={styles.headlineDistance}>
                  {distance}
                  <Text style={styles.headlineUnit}> km</Text>
                </Text>
              )}
              <Text style={styles.date}>{metadata}</Text>
            </View>
          </View>
        </View>

        <View
          style={styles.details}
          onLayout={({ nativeEvent: { layout } }) => {
            viewport.current.detailsY = layout.y;
            checkVisibility();
          }}
        >
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Workout Details
          </Text>
          <Squircle fill={card} corner={26} profile="target">
            <View style={styles.grid}>
              <Metric
                label="Workout Time"
                value={workoutTime(state.elapsedMs)}
                tint={timeColor}
              />
              {state.wallElapsedMs != null &&
                state.wallElapsedMs >= state.elapsedMs + 1000 && (
                  <Metric
                    label="Elapsed Time"
                    value={workoutTime(state.wallElapsedMs)}
                    tint={timeColor}
                  />
                )}
              {distance && (
                <Metric
                  label="Distance"
                  value={distance}
                  unit="KM"
                  tint={distanceColor}
                />
              )}
              {state.activeKcal != null && state.hasFix && (
                <Metric
                  label="Active Kilocalories"
                  value={String(Math.floor(state.activeKcal))}
                  unit="KCAL"
                  tint={energyColor}
                />
              )}
              {state.elevationM != null && (
                <Metric
                  label="Elevation Gain"
                  value={String(Math.round(state.elevationM))}
                  unit="M"
                  tint={ascentColor}
                />
              )}
              {distance &&
                (state.kind === 'cycle' ? (
                  <Metric
                    label="Avg. Speed"
                    value={(speed * 3.6).toFixed(1)}
                    unit="KM/H"
                    tint={paceColor}
                  />
                ) : (
                  <Metric
                    label="Avg. Pace"
                    value={pace}
                    unit={pace === '—' ? undefined : '/KM'}
                    tint={paceColor}
                  />
                ))}
            </View>
          </Squircle>
          <WorkoutReviewFields
            checkIn={
              <WorkoutCheckInButton
                workoutId={state.id}
                uri={photoUri}
                busy={busy}
                inView={checkInInView}
                preview={sample}
                replayKey={previewLap}
                onCapture={onCapture}
              />
            }
            fields={fields}
            onLayout={({ nativeEvent: { layout } }) => {
              viewport.current.actionsY = layout.y;
              checkVisibility();
            }}
            onChange={onChange}
            disabled={busy}
          />
          {state.goalType !== 'open' && (
            <Squircle fill="#EBF3E5" corner={24} profile="target">
              <Text style={styles.goal}>
                {state.reached ? '✓ Goal reached' : 'Goal'} · {goalLabel(goal)}
              </Text>
            </Squircle>
          )}
          {sample && (
            <View style={styles.sampleFooter}>
              <Text style={styles.sampleLabel}>
                Sample workout · Simulated metrics
              </Text>
              {!photoUri && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Replay Check In effect"
                  disabled={busy}
                  onPress={() => setPreviewLap(previous => previous + 1)}
                  style={({ pressed }) => [
                    styles.replay,
                    pressed && styles.replayPressed,
                  ]}
                >
                  <Text style={styles.replayLabel}>Replay effect</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>
      {!sample && (
        <View style={styles.controls}>
          <Button
            label={busy ? 'Saving…' : 'Save workout'}
            disabled={busy}
            onPress={onSave}
          />
          <Button
            quiet
            label="Discard workout"
            disabled={busy}
            onPress={onDiscard}
          />
        </View>
      )}

      {expanded && route && (
        <Modal animationType="fade" onRequestClose={() => setExpanded(false)}>
          <View style={styles.screen}>
            <WorkoutRouteMap geometry={route} expanded />
            <MapCredits expanded />
            <View
              style={[styles.toolbar, { top: (insets?.top ?? 0) + 10 }]}
              pointerEvents="box-none"
            >
              <HeaderButton
                glyph="back"
                label="Close workout map"
                onPress={() => setExpanded(false)}
                liveGlass={false}
                size={42}
              />
            </View>
            <View style={styles.legend} pointerEvents="none">
              <Text style={styles.legendText}>Slower</Text>
              {['#F48237', '#F3C92C', '#B8CD26', '#55C347', '#079E65'].map(
                tint => (
                  <View
                    key={tint}
                    style={[styles.swatch, { backgroundColor: tint }]}
                  />
                ),
              )}
              <Text style={styles.legendText}>Faster</Text>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: background },
  scroll: { paddingBottom: 16 },
  hero: { position: 'relative', justifyContent: 'flex-end' },
  noMapHero: { paddingTop: 64 },
  toolbar: {
    position: 'absolute',
    top: 10,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mapButton: {
    backgroundColor: '#FFFFFFED',
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  identity: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    alignItems: 'flex-start',
    gap: 5,
  },
  identityMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 12,
    rowGap: 2,
  },
  title: {
    color: ink,
    fontFamily: 'SFProDisplay-Bold',
    fontSize: 31,
    includeFontPadding: false,
    letterSpacing: -0.75,
  },
  headlineDistance: {
    color: '#4E701F',
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 22,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  headlineUnit: { fontSize: 16 },
  date: {
    color: subtle,
    fontFamily: 'SFProText-Regular',
    fontSize: 12,
    includeFontPadding: false,
  },
  details: { paddingTop: 18, paddingHorizontal: 18, gap: 10 },
  sectionTitle: {
    color: ink,
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 19,
    paddingLeft: 2,
    includeFontPadding: false,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 15,
    paddingTop: 12,
    paddingBottom: 6,
  },
  metricCell: {
    width: '50%',
    paddingLeft: 2,
    paddingRight: 6,
    paddingBottom: 8,
    minHeight: 49,
  },
  metricLabel: { fontFamily: 'SFProText-Regular', color: ink, fontSize: 12 },
  metricValue: {
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 25,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
    includeFontPadding: false,
  },
  metricUnit: { fontSize: 16 },
  goal: {
    padding: 15,
    color: '#456731',
    fontFamily: 'SFProText-Semibold',
    fontSize: 14,
  },
  sampleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 31,
    gap: 12,
  },
  sampleLabel: { color: subtle, fontSize: 12, paddingLeft: 4, flex: 1 },
  replay: { justifyContent: 'center', minHeight: 32, paddingHorizontal: 6 },
  replayPressed: { opacity: 0.66 },
  replayLabel: {
    color: '#596497',
    fontFamily: 'SFProText-Semibold',
    fontSize: 12,
  },
  controls: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#DDE3E7',
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  legend: {
    position: 'absolute',
    bottom: 56,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FAFBFCEF',
  },
  swatch: { width: 13, height: 5, borderRadius: 2.5 },
  legendText: {
    paddingHorizontal: 4,
    color: ink,
    fontFamily: 'SFProText-Medium',
    fontSize: 11,
  },
});
