import React, { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
  SvgXml,
} from 'react-native-svg';
import {
  getGlassCapabilities,
  LiquidGlassView,
} from 'react-native-liquid-glassmorphism';
import { colors } from '../../ui/theme';
import { activityColors } from './activity-colors';
import {
  defaultSettings,
  goalLabel,
  outdoorWorkouts,
  type Settings,
  type OutdoorWorkout,
} from './live-workout';
import { workoutIcons } from './workout-icons';

type Glyph = keyof typeof workoutIcons;

export function WorkoutGlyph({
  name,
  size = 20,
  width = size,
  color = colors.ink,
}: {
  name: Glyph;
  size?: number;
  width?: number;
  color?: string;
}) {
  return (
    <SvgXml
      xml={workoutIcons[name]}
      width={width}
      height={size}
      color={color}
    />
  );
}

export function WorkoutPlayGlyph({
  size = 20,
  color = colors.white,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <View style={styles.opticalPlay}>
      <WorkoutGlyph name="play" size={size} color={color} />
    </View>
  );
}

// Two Béziers per corner, measured from the Outdoor Walk reference. Scaling the
// control points preserves the tangent at the edges without stretching corners.
export function squirclePath(
  width: number,
  height: number,
  corner: number,
  profile?: 'target',
) {
  const r = Math.min(width / 2, height / 2, corner);
  // The Target curve was fitted to the 50% edge of three Apple goal cards.
  const a = r * (profile === 'target' ? 0.725 : 0.67585);
  const b = r * (profile === 'target' ? 0.508 : 0.41052);
  const m = r * (profile === 'target' ? 0.244 : 0.20526);
  return [
    `M${width - r} 0 C${width - a} 0 ${width - b} 0 ${width - m} ${m}`,
    `C${width} ${b} ${width} ${a} ${width} ${r} V${height - r}`,
    `C${width} ${height - a} ${width} ${height - b} ${width - m} ${height - m}`,
    `C${width - b} ${height} ${width - a} ${height} ${
      width - r
    } ${height} H${r}`,
    `C${a} ${height} ${b} ${height} ${m} ${height - m}`,
    `C0 ${height - b} 0 ${height - a} 0 ${height - r} V${r}`,
    `C0 ${a} 0 ${b} ${m} ${m} C${b} 0 ${a} 0 ${r} 0 Z`,
  ].join(' ');
}

export function Squircle({
  children,
  fill,
  endFill,
  corner = 35,
  profile,
}: {
  children: ReactNode;
  fill: string;
  endFill?: string;
  corner?: number;
  profile?: 'target';
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setSize(prev =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        );
      }}
    >
      {size.width > 0 && size.height > 0 ? (
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessible={false}
        >
          <Svg width={size.width} height={size.height}>
            {endFill && (
              <Defs>
                <LinearGradient
                  id="targetTint"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <Stop offset="0%" stopColor={fill} />
                  <Stop offset="100%" stopColor={endFill} />
                </LinearGradient>
              </Defs>
            )}
            <Path
              d={squirclePath(size.width, size.height, corner, profile)}
              fill={endFill ? 'url(#targetTint)' : fill}
            />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function HeaderButton({
  glyph,
  label,
  onPress,
  testID,
  size = 46,
  glyphSize = 20,
  liveGlass = true,
}: {
  glyph: Glyph;
  label: string;
  onPress: () => void;
  testID?: string;
  size?: number;
  glyphSize?: number;
  liveGlass?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const glass = liveGlass && !failed && getGlassCapabilities().supportsBlur;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      hitSlop={Math.max(0, (44 - size) / 2)}
      style={({ pressed }) => [
        styles.glassButton,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.pressed,
      ]}
    >
      {glass && (
        <LiquidGlassView
          pointerEvents="none"
          accessibilityElementsHidden
          style={StyleSheet.absoluteFill}
          borderRadius={size / 2}
          tintColor="rgba(255, 253, 247, 0.40)"
          blurRadius={11}
          thickness={0.22}
          magnification={1}
          ior={1.08}
          refraction
          rim
          edgeReflectionStrength={0.14}
          interactive={false}
          onError={() => setFailed(true)}
        />
      )}
      {!liveGlass && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={size} height={size}>
            <Defs>
              <LinearGradient
                id="buttonTint"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <Stop offset="0%" stopColor="#FFFFFF" />
                <Stop offset="100%" stopColor="#E8EBE2" />
              </LinearGradient>
            </Defs>
            <Circle
              cx={size / 2 - 1}
              cy={size / 2 - 1}
              r={size / 2 - 1}
              fill="url(#buttonTint)"
            />
          </Svg>
        </View>
      )}
      <WorkoutGlyph name={glyph} size={glyphSize} />
    </Pressable>
  );
}

function CardOption({
  icon,
  label,
  onPress,
  selected = false,
  caption,
}: {
  icon: Glyph;
  label: string;
  onPress: () => void;
  selected?: boolean;
  caption?: string;
}) {
  return (
    <View style={styles.option}>
      <Squircle
        fill={selected ? activityColors.selected : activityColors.pill}
        corner={20}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected }}
          onPress={onPress}
          style={({ pressed }) => [
            styles.optionButton,
            pressed && styles.pressed,
          ]}
        >
          <WorkoutGlyph
            name={icon}
            size={18}
            color={selected ? activityColors.greenInk : activityColors.ink}
          />
          {caption && (
            <Text
              style={[styles.optionLabel, selected && styles.selectedLabel]}
            >
              {caption}
            </Text>
          )}
        </Pressable>
      </Squircle>
    </View>
  );
}

export function WorkoutCards({
  settings,
  active = true,
  onManual,
  onDevices,
  onMusic,
  onVoice,
  onGoal,
  onStart,
  onPreview,
  onPreviewOptions,
}: {
  settings: Settings;
  active?: boolean;
  onManual: () => void;
  onDevices: () => void;
  onMusic: () => void;
  onVoice: (workout: OutdoorWorkout) => void;
  onGoal: (workout: OutdoorWorkout) => void;
  onStart: (workout: OutdoorWorkout) => void;
  onPreview?: () => void;
  onPreviewOptions?: () => void;
}) {
  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {outdoorWorkouts.map(workout => {
          const config = settings[workout.kind] ?? defaultSettings;
          const hasGoal = config.goal.type !== 'open';
          return (
            <Squircle key={workout.kind} fill={activityColors.card}>
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <WorkoutGlyph
                    name={workout.kind}
                    size={47}
                    width={39}
                    color={activityColors.greenInk}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Start ${workout.title}`}
                    testID={`workout-start-${workout.kind}`}
                    onPress={() => onStart(workout)}
                    style={({ pressed }) => [
                      styles.start,
                      pressed && styles.pressed,
                    ]}
                  >
                    <WorkoutPlayGlyph color={activityColors.ink} />
                  </Pressable>
                </View>
                <Text style={styles.cardTitle}>{workout.title}</Text>
                <View style={styles.options}>
                  <CardOption
                    icon="music"
                    label={`Music for ${workout.title}`}
                    onPress={onMusic}
                  />
                  <CardOption
                    icon="voice"
                    label={`Voice cues for ${workout.title}`}
                    selected={config.voice}
                    onPress={() => onVoice(workout)}
                  />
                  <CardOption
                    icon="goal"
                    label={`Goals for ${workout.title}`}
                    selected={hasGoal}
                    caption={hasGoal ? goalLabel(config.goal) : undefined}
                    onPress={() => onGoal(workout)}
                  />
                </View>
              </View>
            </Squircle>
          );
        })}
        {onPreview && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Preview Hồ Xuân Hương workout"
            onPress={onPreview}
            onLongPress={onPreviewOptions}
            style={styles.preview}
          >
            <Text style={styles.previewText}>Preview · Hồ Xuân Hương</Text>
          </Pressable>
        )}
      </ScrollView>
      <View style={styles.header} pointerEvents="box-none">
        <Text style={styles.title} accessibilityRole="header">
          Workout
        </Text>
        <View style={styles.headerActions}>
          <HeaderButton
            glyph="compose"
            label="Log a completed workout"
            liveGlass={active}
            onPress={onManual}
            testID="workout-compose"
          />
          <HeaderButton
            glyph="device"
            label="Heart rate devices"
            liveGlass={active}
            onPress={onDevices}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: activityColors.page },
  preview: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  previewText: { color: activityColors.greenInk, fontSize: 15, fontWeight: '600' },
  list: { paddingTop: 76, paddingBottom: 88, paddingHorizontal: 23, gap: 10 },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    minHeight: 64,
    paddingHorizontal: 23,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: activityColors.page,
  },
  title: {
    color: activityColors.ink,
    flexShrink: 1,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -1.2,
  },
  headerActions: { flexDirection: 'row', gap: 10 },
  glassButton: {
    height: 46,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
    backgroundColor: 'rgba(255,253,247,0.65)',
    borderWidth: 1,
    borderColor: '#DCE4D8',
  },
  card: { paddingHorizontal: 19, paddingVertical: 17, gap: 10 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    color: activityColors.ink,
    fontSize: 23,
    fontWeight: '700',
    letterSpacing: -0.55,
    includeFontPadding: false,
  },
  start: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: activityColors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  options: { flexDirection: 'row', gap: 7, marginTop: 3 },
  option: { flex: 1 },
  optionButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    gap: 4,
  },
  optionLabel: {
    fontSize: 12,
    color: activityColors.ink,
    fontWeight: '700',
    flexShrink: 1,
  },
  selectedLabel: { color: activityColors.greenInk },
  pressed: { opacity: 0.63 },
  // The optical center of the Play symbol is left of its bounding-box center.
  opticalPlay: { transform: [{ translateX: 1.3 }] },
});
