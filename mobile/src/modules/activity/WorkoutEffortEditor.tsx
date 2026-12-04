import React, { useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { addDays, toDateKey } from '../../shared/dates';
import { TRAINING_GUIDES } from '../insights/training-guides';
import { getActivities } from './activity';

export function effortBand(value: number) {
  if (value <= 3)
    return {
      title: 'Easy',
      color: '#007557',
      tint: '#DFF4E9',
      top: '#D0EBDB',
      middle: '#E1F0E8',
    };
  if (value <= 6)
    return {
      title: 'Moderate',
      color: '#3658C7',
      tint: '#E4EBFF',
      top: '#DCE7FA',
      middle: '#E8EFFB',
    };
  if (value <= 9)
    return {
      title: 'Hard',
      color: '#753BC0',
      tint: '#F1E7FF',
      top: '#EBDEF7',
      middle: '#F2EAF9',
    };
  return {
    title: 'All Out',
    color: '#B42C73',
    tint: '#FBE4F0',
    top: '#F6DCE9',
    middle: '#FAEAF2',
  };
}

type Detail = 'info' | 'load';
type Icon = 'close' | 'check' | 'back' | 'next' | 'info';

const ink = '#152D26';
const chartWidth = 328;
const chartHeight = 145;
const displayHeight = 167;
const thumbY = 130;
const dotStart = 16;
const dotEnd = 310;
const dotStep = (dotEnd - dotStart) / 9;

// The four caps follow the proportions of the reference, including the two narrower bands.
const effortCaps = [
  'M0 120C0 114 3 110 8 108L79 88C91 84 96 87 96 98V131C96 140 93 143 84 143H12C4 143 0 139 0 131Z',
  'M102 96C102 90 105 86 111 84L177 60C188 56 194 60 194 71V131C194 140 191 143 182 143H114C106 143 102 139 102 131Z',
  'M200 62C200 55 203 52 209 50L246 36C256 32 262 35 262 46V131C262 140 259 143 250 143H212C204 143 200 139 200 131Z',
  'M268 47C268 40 271 37 277 35L313 18C322 14 328 18 328 29V131C328 140 325 143 316 143H280C272 143 268 139 268 131Z',
];

const iconPaths: Record<Icon, string> = {
  close: 'M5 5l10 10M15 5 5 15',
  check: 'm4.5 10 3.5 3.5L15.5 6',
  back: 'm12 4.5-5.5 5.5 5.5 5.5',
  next: 'm8 5 5 5-5 5',
  info: 'M10 9.5v4M10 6.6v.1',
};

function EffortIcon({ name, size = 18 }: { name: Icon; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      {name === 'info' && (
        <Circle
          cx={10}
          cy={10}
          r={7.7}
          stroke={ink}
          strokeWidth={1.35}
          fill="none"
        />
      )}
      <Path
        d={iconPaths[name]}
        fill="none"
        stroke={ink}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function EffortControl({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: Icon;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={5}
      style={({ pressed }) => [styles.control, pressed && styles.pressed]}
    >
      <EffortIcon name={icon} />
    </Pressable>
  );
}

function Backdrop({ value }: { value: number }) {
  const band = effortBand(value);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="effortPanel" x1="0" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor={band.top} />
            <Stop offset="0.46" stopColor={band.middle} />
            <Stop offset="1" stopColor="#F5F8F5" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#effortPanel)" />
      </Svg>
    </View>
  );
}

function EffortScale({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const position = useRef(new Animated.Value(0)).current;
  const dragging = useRef(false);
  const selected = useRef(value);
  const origin = useRef(0);
  const band = effortBand(value);
  const scale = width / chartWidth;
  const diameter = 31 * scale;

  useEffect(() => {
    if (!dragging.current) {
      selected.current = value;
      position.setValue((dotStart + (value - 1) * dotStep) * scale);
    }
  }, [value, position, scale]);

  function move(x: number) {
    if (!scale) return;
    const logical = Math.max(dotStart, Math.min(dotEnd, x / scale));
    position.setValue(logical * scale);
    const next = Math.round((logical - dotStart) / dotStep) + 1;
    if (next !== selected.current) {
      selected.current = next;
      onChange(next);
    }
  }

  function release() {
    dragging.current = false;
    Animated.timing(position, {
      toValue: (dotStart + (selected.current - 1) * dotStep) * scale,
      duration: 130,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  return (
    <View
      style={styles.scale}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Workout effort"
      accessibilityValue={{
        min: 1,
        max: 10,
        now: value,
        text: value + ' of 10, ' + band.title,
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        const delta = nativeEvent.actionName === 'increment' ? 1 : -1;
        onChange(Math.max(1, Math.min(10, value + delta)));
      }}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={({ nativeEvent }) => {
        dragging.current = true;
        position.stopAnimation();
        origin.current = nativeEvent.pageX - nativeEvent.locationX;
        move(nativeEvent.locationX);
      }}
      onResponderMove={({ nativeEvent }) =>
        move(nativeEvent.pageX - origin.current)
      }
      onResponderRelease={release}
      onResponderTerminate={release}
      onResponderTerminationRequest={() => false}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 328 145"
          preserveAspectRatio="none"
        >
          {effortCaps.map(path => (
            <Path key={path} d={path} fill={band.color} fillOpacity={0.145} />
          ))}
          {Array.from({ length: 10 }, (_, index) => (
            <Circle
              key={index}
              cx={dotStart + index * dotStep}
              cy={thumbY}
              r={1.25}
              fill={ink}
              opacity={0.34}
            />
          ))}
        </Svg>
        {width > 0 && (
          <Animated.View
            style={[
              styles.thumb,
              {
                width: diameter,
                height: diameter,
                borderRadius: diameter / 2,
                left: -diameter / 2,
                top:
                  (thumbY / chartHeight) * displayHeight * scale - diameter / 2,
                transform: [{ translateX: position }],
              },
            ]}
          />
        )}
      </View>
    </View>
  );
}

const effortHelp = TRAINING_GUIDES.find(guide => guide.id === 'effort');

function TrainingLoad() {
  const today = toDateKey(new Date());
  // A local snapshot of saved, explicitly rated workouts.
  const rated = getActivities({ from: addDays(today, -6), to: today }).filter(
    workout => typeof workout.effort === 'number',
  );
  const load = rated.reduce((sum, workout) => {
    const effort = typeof workout.effort === 'number' ? workout.effort : 0;
    return sum + (effort * workout.durationSec) / 60;
  }, 0);
  return (
    <View style={styles.detailContent}>
      <Text style={styles.detailTitle}>Training Load</Text>
      <Text style={styles.detailLabel}>Last 7 days</Text>
      {rated.length ? (
        <>
          <Text style={styles.loadValue}>
            {Math.round(load).toLocaleString()}
            <Text style={styles.detailLabel}> effort-min</Text>
          </Text>
          <Text style={styles.detailBody}>
            {rated.length} rated {rated.length === 1 ? 'workout' : 'workouts'}
          </Text>
        </>
      ) : (
        <Text style={styles.detailBody}>
          No rated workouts in the last 7 days.
        </Text>
      )}
      <Text style={styles.detailBody}>
        Each saved workout contributes its effort rating × workout minutes.
      </Text>
    </View>
  );
}

export function WorkoutEffortEditor({
  value,
  onChange,
  onClose,
  onSave,
  submitting,
  error,
}: {
  value: number;
  onChange: (value: number) => void;
  onClose: () => void;
  onSave: () => void;
  submitting: boolean;
  error: boolean;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const screen = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext);
  const height = panelHeight || screen.height * 0.96;
  const titleOffset = Math.max(16, height * 0.195 - 53);
  const chartGap = Math.max(23, Math.min(61, height * 0.13 - 35));
  const band = effortBand(value);

  function back() {
    if (detail) setDetail(null);
    else if (!submitting) onClose();
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={back}>
      <View style={styles.dimmer}>
        <View accessibilityViewIsModal style={styles.sheetFrame}>
          <View
            style={styles.sheet}
            onLayout={event => setPanelHeight(event.nativeEvent.layout.height)}
          >
            <Backdrop value={value} />
            <View style={styles.header}>
              <EffortControl
                icon={detail ? 'back' : 'close'}
                label={detail ? 'Back to effort' : 'Cancel edit'}
                onPress={back}
              />
              {!detail && (
                <EffortControl
                  icon="check"
                  label="Save effort"
                  onPress={onSave}
                  disabled={submitting}
                />
              )}
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.body,
                { paddingBottom: Math.max(insets?.bottom ?? 0, 28) },
              ]}
            >
              {detail === 'load' ? (
                <TrainingLoad />
              ) : detail === 'info' ? (
                <View style={styles.detailContent}>
                  <Text style={styles.detailTitle}>{effortHelp?.title}</Text>
                  <Text style={styles.detailBody}>
                    {effortHelp?.sections[0].text}
                  </Text>
                </View>
              ) : (
                <>
                  <Text
                    accessibilityRole="header"
                    style={[styles.title, { marginTop: titleOffset }]}
                  >
                    Rate Your Effort
                  </Text>
                  <View style={[styles.scaleGroup, { marginTop: chartGap }]}>
                    <EffortScale value={value} onChange={onChange} />
                    <View style={styles.rating}>
                      <View
                        style={[styles.score, { backgroundColor: band.tint }]}
                      >
                        <Text style={[styles.scoreText, { color: band.color }]}>
                          {value}
                        </Text>
                      </View>
                      <Text style={styles.ratingText}>{band.title}</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="About effort ratings"
                        hitSlop={10}
                        onPress={() => setDetail('info')}
                        style={styles.info}
                      >
                        <EffortIcon name="info" size={15} />
                      </Pressable>
                    </View>
                    {error && (
                      <Text
                        accessibilityLiveRegion="polite"
                        style={styles.detailBody}
                      >
                        Couldn’t save. Please try again.
                      </Text>
                    )}
                  </View>
                  <View style={styles.footer}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setDetail('load')}
                      style={({ pressed }) => [
                        styles.load,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.loadText}>
                        View Current Training Load
                      </Text>
                      <EffortIcon name="next" size={15} />
                    </Pressable>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dimmer: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#142B253A' },
  sheetFrame: {
    height: '96%',
    backgroundColor: '#F5F8F5',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
  },
  sheet: { flex: 1, width: '100%', alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingTop: 15,
  },
  control: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#24483B18',
  },
  pressed: { opacity: 0.7 },
  body: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
    maxWidth: 530,
    paddingHorizontal: 16,
  },
  title: {
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 23,
    letterSpacing: -0.3,
    textAlign: 'center',
    color: ink,
    includeFontPadding: false,
  },
  scaleGroup: { gap: 8 },
  scale: { width: '100%', aspectRatio: chartWidth / displayHeight },
  thumb: {
    position: 'absolute',
    backgroundColor: '#FFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#1A48352B',
    elevation: 3,
  },
  rating: {
    minHeight: 44,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF64',
  },
  score: {
    minHeight: 24,
    minWidth: 24,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  scoreText: {
    fontFamily: 'SFProText-Semibold',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  ratingText: {
    color: ink,
    fontFamily: 'SFProText-Medium',
    fontSize: 15,
    flex: 1,
  },
  info: { padding: 3 },
  footer: { marginTop: 'auto', paddingTop: 35 },
  load: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 13,
    borderRadius: 13,
    backgroundColor: '#213D3311',
  },
  loadText: {
    flex: 1,
    color: ink,
    fontFamily: 'SFProText-Medium',
    fontSize: 13,
  },
  detailContent: { marginTop: 45, gap: 12 },
  detailTitle: {
    color: ink,
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 30,
  },
  detailLabel: { color: ink, fontFamily: 'SFProText-Medium', fontSize: 14 },
  detailBody: { color: ink, fontFamily: 'SFProText-Regular', fontSize: 15 },
  loadValue: {
    color: ink,
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 40,
    letterSpacing: -0.7,
  },
});
