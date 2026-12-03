import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ID_PREFIX, newId } from '../../shared/ids';
import { ROUTES } from '../../shared/routes';
import { colors } from '../../ui/theme';
import { HomeDock, type TabRoute } from '../home/Dock';
import { ActivityWheel } from './ActivityWheel';
import {
  calorieMax,
  calorieStep,
  defaultTarget,
  distanceUnits,
  metersPerUnit,
  openGoal,
  targetLabel,
  targetsFor,
  validTarget,
  type Goal,
  type OutdoorWorkout,
  type TargetPreset,
  type WorkoutSettings,
} from './live-workout';
import { HeaderButton, Squircle, WorkoutGlyph } from './WorkoutCards';

// A subtle tint on the cards keeps the brighter action colors readable on the light theme.
const palettes = {
  open: {
    card: '#F3FAE4',
    cardEnd: '#E1F0C8',
    action: '#91D834',
    ink: '#3B6500',
    chip: '#E3EBCE',
  },
  calories: {
    card: '#FFF3F7',
    cardEnd: '#F7DBE7',
    action: '#EB7198',
    ink: '#8D2A48',
    chip: '#EFD7E0',
  },
  time: {
    card: '#FFF8E0',
    cardEnd: '#F7EBBE',
    action: '#F4D246',
    ink: '#725B00',
    chip: '#EDE4B7',
  },
  distance: {
    card: '#EFF9FF',
    cardEnd: '#D8EEF9',
    action: '#3AB6EB',
    ink: '#005D85',
    chip: '#CDDFEB',
  },
};
const titles = {
  open: 'Quick Start',
  calories: 'Kilocalories',
  time: 'Time',
  distance: 'Distance',
};
const glyphs = {
  open: 'targetQuick',
  calories: 'targetCalories',
  time: 'targetTime',
  distance: 'targetDistance',
} as const;
const playInk = '#111610';
const surface = '#EEEDE9';

function usePush(visible: boolean) {
  const progress = useSharedValue(0);
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  function move(to: number, done?: () => void) {
    if (reduce) {
      progress.value = to;
      done?.();
      return;
    }
    progress.value = withTiming(
      to,
      { duration: 450, easing: Easing.bezier(0.19, 0.76, 0.25, 1) },
      finished => {
        if (finished && done) scheduleOnRN(done);
      },
    );
  }
  useEffect(() => {
    if (visible) move(1);
    // A mounted page enters once. Closing is driven by its Back action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const behind = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * 0.25 * progress.value }],
  }));
  const ahead = useAnimatedStyle(() => ({
    transform: [{ translateX: width * (1 - progress.value) }],
  }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.12 * progress.value }));
  return { behind, ahead, shadow, close: (done: () => void) => move(0, done) };
}

type NavigatorProps = {
  children: ReactNode;
  workout: OutdoorWorkout | null;
  settings: WorkoutSettings;
  onClose: () => void;
  onTab: (route: TabRoute) => void;
  onMusic: () => void;
  onVoice: () => void;
  onDevices: () => void;
  onStart: (goal: Goal) => void;
  onChange: (update: Partial<WorkoutSettings>) => void;
};

export type TargetsHandle = { back: () => boolean };

export const WorkoutTargets = forwardRef<TargetsHandle, NavigatorProps>(
  function WorkoutTargets(
    {
      children,
      workout,
      settings,
      onClose,
      onTab,
      onMusic,
      onVoice,
      onDevices,
      onStart,
      onChange,
    },
    ref,
  ) {
    const [goalsOnly, setGoalsOnly] = useState(false);
    const [editing, setEditing] = useState<TargetPreset | null>(null);
    const editorBack = useRef<(() => void) | null>(null);
    const closing = useRef(false);
    const list = usePush(workout !== null);
    const editor = usePush(editing !== null);
    const presets = targetsFor(settings);

    function closeList() {
      if (closing.current) return;
      closing.current = true;
      list.close(() => {
        closing.current = false;
        setGoalsOnly(false);
        onClose();
      });
    }

    function closeEditor() {
      if (closing.current) return;
      closing.current = true;
      editor.close(() => {
        closing.current = false;
        setEditing(null);
      });
    }

    useImperativeHandle(ref, () => ({
      back() {
        if (!workout) return false;
        if (editing) editorBack.current?.();
        else closeList();
        return true;
      },
    }));

    function store(draft: TargetPreset) {
      const found = presets.some(preset => preset.id === draft.id);
      onChange({
        goal: { type: draft.type, value: draft.value },
        targets: found
          ? presets.map(preset => (preset.id === draft.id ? draft : preset))
          : [...presets, draft],
      });
    }

    function remove(draft: TargetPreset) {
      onChange({
        targets: presets.filter(preset => preset.id !== draft.id),
        ...(settings.goal.type === draft.type &&
        settings.goal.value === draft.value
          ? { goal: openGoal }
          : {}),
      });
      closeEditor();
    }

    function add() {
      const editNew = (type: TargetPreset['type']) =>
        setEditing(defaultTarget(type, newId(ID_PREFIX.activity)));
      Alert.alert(
        'Add a goal',
        undefined,
        [
          { text: 'Kilocalories', onPress: () => editNew('calories') },
          { text: 'Time', onPress: () => editNew('time') },
          { text: 'Distance', onPress: () => editNew('distance') },
        ],
        { cancelable: true },
      );
    }

    return (
      <View style={styles.screen}>
        <Animated.View
          style={[styles.page, list.behind]}
          pointerEvents={workout ? 'none' : 'auto'}
          importantForAccessibility={workout ? 'no-hide-descendants' : 'auto'}
        >
          {children}
        </Animated.View>
        {workout && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.scrim, list.shadow]}
            />
            <Animated.View style={[styles.page, list.ahead]}>
              <Animated.View
                style={[styles.page, editor.behind]}
                pointerEvents={editing ? 'none' : 'auto'}
                importantForAccessibility={
                  editing ? 'no-hide-descendants' : 'auto'
                }
              >
                <TargetHeader title={workout.title} onBack={closeList} compact>
                  <HeaderButton
                    glyph="device"
                    liveGlass={false}
                    label="Heart rate devices"
                    onPress={onDevices}
                    size={38}
                    glyphSize={19}
                  />
                </TargetHeader>
                <ScrollView
                  contentContainerStyle={styles.content}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.media}>
                    <TargetMedia
                      name="music"
                      title="Music and Media"
                      subtitle="Music apps"
                      onPress={onMusic}
                    />
                    <TargetMedia
                      name="voice"
                      title="Voice Cues"
                      subtitle={settings.voice ? 'On' : 'Off'}
                      onPress={onVoice}
                    />
                  </View>
                  <View style={styles.filters} accessibilityRole="tablist">
                    {[false, true].map(only => (
                      <Pressable
                        key={String(only)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: only === goalsOnly }}
                        onPress={() => setGoalsOnly(only)}
                        style={[
                          styles.filter,
                          only === goalsOnly && styles.filterSelected,
                        ]}
                      >
                        <WorkoutGlyph
                          name={only ? 'targetTime' : 'goalList'}
                          size={14}
                        />
                        <Text style={styles.filterText}>
                          {only ? 'Goals' : 'All'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {!goalsOnly && (
                    <TargetRow onStart={() => onStart(openGoal)} />
                  )}
                  {presets.map(preset => (
                    <TargetRow
                      key={preset.id}
                      preset={preset}
                      onEdit={() => setEditing(preset)}
                      onStart={() => {
                        onChange({
                          goal: { type: preset.type, value: preset.value },
                        });
                        onStart(preset);
                      }}
                    />
                  ))}
                  {presets.length < 13 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Add a goal"
                      onPress={add}
                      style={styles.add}
                    >
                      <WorkoutGlyph
                        name="plus"
                        size={23}
                        color={colors.accent}
                      />
                    </Pressable>
                  )}
                </ScrollView>
              </Animated.View>
              {editing && (
                <>
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.scrim, editor.shadow]}
                  />
                  <Animated.View style={[styles.page, editor.ahead]}>
                    <TargetEditor
                      key={editing.id}
                      preset={editing}
                      back={editorBack}
                      onSave={store}
                      isNew={!presets.some(preset => preset.id === editing.id)}
                      onClose={closeEditor}
                      onRemove={
                        presets.some(preset => preset.id === editing.id) &&
                        presets.filter(preset => preset.type === editing.type)
                          .length > 1
                          ? remove
                          : undefined
                      }
                      onStart={onStart}
                    />
                  </Animated.View>
                </>
              )}
            </Animated.View>
          </>
        )}
        <View style={styles.dock} pointerEvents="box-none">
          <HomeDock current={ROUTES.workouts} onSelect={onTab} />
        </View>
      </View>
    );
  },
);

function TargetMedia({
  name,
  title,
  subtitle,
  onPress,
}: {
  name: 'music' | 'voice';
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.mediaTile}>
      <Squircle fill={surface} corner={27} profile="target">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityHint={subtitle}
          onPress={onPress}
          style={({ pressed }) => [
            styles.mediaButton,
            pressed && styles.pressed,
          ]}
        >
          <WorkoutGlyph name={name} size={14} />
          <Text style={styles.mediaTitle}>{title}</Text>
          <Text style={styles.mediaSubtitle}>{subtitle}</Text>
        </Pressable>
      </Squircle>
    </View>
  );
}

function TargetHeader({
  title,
  onBack,
  children,
  compact = false,
}: {
  title: string;
  onBack: () => void;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <View style={[styles.header, compact && styles.compactHeader]}>
      <View style={styles.headerButtons}>
        <HeaderButton
          glyph="back"
          liveGlass={false}
          label="Back"
          onPress={onBack}
          size={38}
          glyphSize={17}
        />
        {compact && (
          <Text style={styles.compactTitle} accessibilityRole="header">
            {title}
          </Text>
        )}
        <View style={styles.headerEnd}>{children}</View>
      </View>
      {!compact && (
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      )}
    </View>
  );
}

function TargetRow({
  preset,
  onEdit,
  onStart,
}: {
  preset?: TargetPreset;
  onEdit?: () => void;
  onStart: () => void;
}) {
  const type = preset?.type ?? 'open';
  const palette = palettes[type];
  const value = preset && targetLabel(preset);
  return (
    <Squircle
      fill={palette.card}
      endFill={palette.cardEnd}
      corner={27}
      profile="target"
    >
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            preset ? `Edit ${titles[type]} goal, ${value}` : titles.open
          }
          testID={preset && `workout-target-edit-${preset.id}`}
          onPress={onEdit ?? onStart}
          style={({ pressed }) => [styles.rowBody, pressed && styles.pressed]}
        >
          <WorkoutGlyph
            name={glyphs[type]}
            size={type === 'distance' ? 27 : 25}
            color={palette.ink}
          />
          <View style={styles.rowLabels}>
            <Text style={styles.rowTitle}>{titles[type]}</Text>
            {preset && (
              <Text style={[styles.rowValue, { color: palette.ink }]}>
                {type === 'calories' ? value?.replace(' ', '') : value}
              </Text>
            )}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            preset
              ? `Start ${titles[type]} goal, ${value}`
              : 'Start without a goal'
          }
          testID={`workout-target-start-${preset?.id ?? 'open'}`}
          onPress={onStart}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
        >
          <View style={[styles.playDisc, { backgroundColor: palette.action }]}>
            <View style={styles.playOpticalCenter}>
              <WorkoutGlyph
                name="targetPlay"
                size={16}
                width={14}
                color={playInk}
              />
            </View>
          </View>
        </Pressable>
      </View>
    </Squircle>
  );
}

type Picker = 'value' | 'unit';

function TargetEditor({
  preset,
  isNew,
  back,
  onSave,
  onClose,
  onRemove,
  onStart,
}: {
  preset: TargetPreset;
  isNew: boolean;
  back: React.RefObject<(() => void) | null>;
  onSave: (draft: TargetPreset) => void;
  onClose: () => void;
  onRemove?: (draft: TargetPreset) => void;
  onStart: (goal: Goal) => void;
}) {
  const [draft, setDraft] = useState(preset);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [mountedWheel, setMountedWheel] = useState<Picker | null>(null);
  const [wheelRevision, setWheelRevision] = useState(0);
  useEffect(() => {
    // Build the first wheel after the page push so the value chip opens immediately.
    const timer = setTimeout(
      () => setMountedWheel(current => current ?? 'value'),
      480,
    );
    return () => clearTimeout(timer);
  }, []);
  const pickerMode = useRef<Picker | null>(null);
  const expanded = useSharedValue(0);
  const reduce = useReducedMotion();
  const { height } = useWindowDimensions();
  const pickerHeight = wheelRow * (height < 560 ? 5 : 7) + 23;
  const draftLabel = targetLabel(draft);
  const palette = palettes[draft.type];
  const enabled = validTarget(draft);
  // Keep both viewports fixed during the transition. Only transforms and opacity animate.
  const buttonPosition = useAnimatedStyle(() => ({
    transform: [{ translateY: expanded.value * pickerHeight }],
  }));
  const wheelPosition = useAnimatedStyle(() => ({
    transform: [{ translateY: (expanded.value - 1) * pickerHeight }],
    opacity: expanded.value,
  }));

  function show(next: Picker | null) {
    pickerMode.current = next;
    setPicker(next);
    if (next) setMountedWheel(next);
    expanded.value = reduce
      ? next
        ? 1
        : 0
      : withTiming(next ? 1 : 0, {
          duration: 300,
          easing: Easing.bezier(0.22, 0.68, 0.25, 1),
        });
  }

  function finish() {
    const changedUnit =
      draft.type === 'distance' &&
      preset.type === 'distance' &&
      draft.unit !== preset.unit;
    if (enabled && (isNew || draft.value !== preset.value || changedUnit)) {
      onSave(draft);
    }
    onClose();
  }

  back.current = () => {
    if (pickerMode.current) show(null);
    else finish();
  };

  const toggle = (next: Picker) =>
    show(pickerMode.current === next ? null : next);

  return (
    <>
      <TargetHeader
        title={
          draft.type === 'calories'
            ? 'Kilocalorie Goal'
            : `${titles[draft.type]} Goal`
        }
        onBack={finish}
      >
        <HeaderButton
          glyph="more"
          liveGlass={false}
          label="Goal options"
          size={38}
          glyphSize={17}
          onPress={() =>
            Alert.alert('Goal options', undefined, [
              {
                text: 'Reset to default',
                onPress: () => {
                  show(null);
                  setDraft(defaultTarget(preset.type, preset.id));
                  setWheelRevision(value => value + 1);
                },
              },
              ...(onRemove
                ? [
                    {
                      text: 'Delete goal',
                      style: 'destructive' as const,
                      onPress: () => onRemove(preset),
                    },
                  ]
                : []),
              { text: 'Cancel', style: 'cancel' },
            ])
          }
        />
      </TargetHeader>
      <View style={styles.content}>
        <View style={styles.field}>
          <Pressable
            style={styles.fieldLabel}
            onPress={() => show(null)}
            accessible={false}
          >
            <WorkoutGlyph
              name={glyphs[draft.type]}
              size={22}
              color={palette.ink}
            />
            <Text style={styles.fieldText}>
              {draft.type === 'calories' ? 'Calories' : titles[draft.type]}
            </Text>
          </Pressable>
          <TargetChip
            label={`${titles[draft.type]} value, ${draftLabel}`}
            value={
              draft.type === 'distance' ? draftLabel.split(' ')[0] : draftLabel
            }
            id="workout-target-value"
            palette={palette}
            active={picker === 'value'}
            onPress={() => toggle('value')}
          />
          {draft.type === 'distance' && (
            <TargetChip
              label={`Distance units, ${
                distanceUnits.find(unit => unit.key === draft.unit)!.label
              }`}
              value={draft.unit}
              id="workout-target-unit"
              palette={palette}
              active={picker === 'unit'}
              onPress={() => toggle('unit')}
            />
          )}
        </View>
        <View style={[styles.pickerAnchor, { height: pickerHeight + 50 }]}>
          <View
            pointerEvents={picker ? 'auto' : 'none'}
            importantForAccessibility={picker ? 'auto' : 'no-hide-descendants'}
            style={[styles.pickerClip, { height: pickerHeight }]}
          >
            {mountedWheel && (
              <Animated.View
                key={wheelRevision}
                style={[
                  styles.pickerInner,
                  { height: pickerHeight },
                  wheelPosition,
                ]}
              >
                <View
                  pointerEvents="none"
                  testID="workout-target-wheel-band"
                  style={[
                    styles.wheelHighlight,
                    {
                      backgroundColor: palette.chip,
                      top: (pickerHeight - wheelRow) / 2,
                    },
                  ]}
                />
                {mountedWheel === 'unit' && draft.type === 'distance' ? (
                  <TargetWheel
                    key="unit"
                    height={pickerHeight}
                    length={distanceUnits.length}
                    index={distanceUnits.findIndex(
                      unit => unit.key === draft.unit,
                    )}
                    label="Units"
                    color={palette.ink}
                    display={index => distanceUnits[index].label}
                    onChange={index =>
                      setDraft(current =>
                        current.type === 'distance'
                          ? { ...current, unit: distanceUnits[index].key }
                          : current,
                      )
                    }
                  />
                ) : (
                  <ValueWheels
                    key={draft.type === 'distance' ? draft.unit : draft.type}
                    draft={draft}
                    height={pickerHeight}
                    color={palette.ink}
                    onChange={change =>
                      setDraft(current => ({
                        ...current,
                        value: change(current.value),
                      }))
                    }
                  />
                )}
              </Animated.View>
            )}
          </View>
          <Animated.View style={[styles.pickerButton, buttonPosition]}>
            <Pressable
              testID="workout-target-start-editor"
              accessibilityRole="button"
              accessibilityState={{ disabled: !enabled }}
              disabled={!enabled}
              onPress={() => {
                onSave(draft);
                onStart(draft);
              }}
              style={({ pressed }) => [
                styles.cta,
                { backgroundColor: palette.action },
                (pressed || !enabled) && styles.pressed,
              ]}
            >
              <Text style={styles.ctaText}>Start Workout</Text>
            </Pressable>
          </Animated.View>
        </View>
      </View>
    </>
  );
}

function TargetChip({
  label,
  value,
  id,
  palette,
  active,
  onPress,
}: {
  label: string;
  value: string;
  id: string;
  palette: typeof palettes.time;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: active }}
      hitSlop={{ top: 7, bottom: 7 }}
      testID={id}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: active ? palette.chip : surface },
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[styles.chipText, { color: active ? palette.ink : colors.ink }]}
      >
        {value}
      </Text>
    </Pressable>
  );
}

const wheelRow = 27;
const pad = (number: number) => String(number).padStart(2, '0');

const secondsPerColumn = [3600, 60, 1];
const timeIndex = (seconds: number, column: number) =>
  Math.floor(seconds / secondsPerColumn[column]) % (column ? 60 : 25);

function ValueWheels({
  draft,
  height,
  color,
  onChange,
}: {
  draft: TargetPreset;
  height: number;
  color: string;
  onChange: (change: (previous: number) => number) => void;
}) {
  if (draft.type === 'time') {
    return (
      <>
        {['hr', 'min', 'sec'].map((label, column) => (
          <TargetWheel
            key={label}
            height={height}
            length={column === 0 ? 25 : 60}
            index={timeIndex(draft.value, column)}
            label={label}
            color={color}
            display={index => `${column === 0 ? index : pad(index)} ${label}`}
            onChange={index =>
              onChange(
                previous =>
                  previous +
                  (index - timeIndex(previous, column)) *
                    secondsPerColumn[column],
              )
            }
          />
        ))}
      </>
    );
  }

  if (draft.type === 'calories') {
    return (
      <TargetWheel
        height={height}
        length={calorieMax / calorieStep}
        index={draft.value / calorieStep - 1}
        label="Kilocalories"
        color={color}
        display={index => String((index + 1) * calorieStep)}
        onChange={index => onChange(() => (index + 1) * calorieStep)}
      />
    );
  }

  const { unit } = draft;
  const multiplier = metersPerUnit(unit);
  const decimal = unit === 'km' || unit === 'mi';
  const toHundredths = (meters: number) =>
    Math.round((meters / multiplier) * 100);
  const maxWhole = Math.floor(100000 / multiplier);
  if (!decimal) {
    return (
      <TargetWheel
        height={height}
        length={maxWhole + 1}
        index={Math.min(maxWhole, Math.round(draft.value / multiplier))}
        label={unit}
        color={color}
        display={index => `${index} ${unit}`}
        onChange={index => onChange(() => Math.round(index * multiplier))}
      />
    );
  }
  return (
    <>
      <TargetWheel
        height={height}
        length={maxWhole + 1}
        index={Math.floor(toHundredths(draft.value) / 100)}
        label="Whole distance"
        color={color}
        display={String}
        onChange={index =>
          onChange(previous =>
            Math.round(
              (index + (toHundredths(previous) % 100) / 100) * multiplier,
            ),
          )
        }
      />
      <TargetWheel
        height={height}
        length={100}
        index={toHundredths(draft.value) % 100}
        label="Decimal distance"
        color={color}
        display={index => `.${pad(index)} ${unit}`}
        onChange={index =>
          onChange(previous =>
            Math.round(
              (Math.floor(toHundredths(previous) / 100) + index / 100) *
                multiplier,
            ),
          )
        }
      />
    </>
  );
}

function TargetWheel({
  height,
  length,
  index,
  label,
  color,
  display,
  onChange,
}: {
  height: number;
  length: number;
  index: number;
  label: string;
  color: string;
  display: (index: number) => string;
  onChange: (index: number) => void;
}) {
  return (
    <ActivityWheel
      viewport={{ height, row: wheelRow }}
      value={Math.min(length - 1, Math.max(0, index))}
      count={length}
      display={display}
      textStyle={[styles.wheelText, { color }]}
      label={label}
      onChange={onChange}
    />
  );
}

const sfWeights = {
  Regular: '400',
  Medium: '500',
  Semibold: '600',
  Bold: '700',
} as const;

function targetFont(
  weight: keyof typeof sfWeights,
  opticalSize: 'Text' | 'Display' = 'Text',
) {
  // Android resolves each packaged static face by filename.
  return Platform.OS === 'android'
    ? { fontFamily: `SFPro${opticalSize}-${weight}` }
    : { fontWeight: sfWeights[weight] };
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: colors.background },
  page: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FBFCF8',
  },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  header: { paddingHorizontal: 24, paddingTop: 7, gap: 14, paddingBottom: 19 },
  compactHeader: {
    paddingBottom: 8,
    marginBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#DDDFD9',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  headerEnd: { width: 38, alignItems: 'flex-end' },
  compactTitle: {
    ...targetFont('Semibold'),
    color: colors.ink,
    flex: 1,
    marginHorizontal: 12,
    textAlign: 'center',
    fontSize: 15,
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  title: {
    ...targetFont('Bold', 'Display'),
    color: colors.ink,
    fontSize: 32,
    letterSpacing: -0.8,
    includeFontPadding: false,
  },
  content: { paddingHorizontal: 24, paddingBottom: 105, gap: 8 },
  media: { flexDirection: 'row', gap: 7 },
  mediaTile: { flex: 1 },
  mediaButton: {
    minHeight: 74,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  mediaTitle: {
    ...targetFont('Bold'),
    color: colors.ink,
    fontSize: 13,
    letterSpacing: -0.15,
    includeFontPadding: false,
  },
  mediaSubtitle: {
    ...targetFont('Regular'),
    color: colors.muted,
    fontSize: 12,
    includeFontPadding: false,
  },
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    backgroundColor: surface,
    minHeight: 29,
    paddingHorizontal: 14,
  },
  filterSelected: { backgroundColor: palettes.open.action },
  filterText: {
    ...targetFont('Medium'),
    color: playInk,
    fontSize: 12,
    includeFontPadding: false,
  },
  row: {
    minHeight: 74.5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 11,
  },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingLeft: 13,
    paddingRight: 6,
    gap: 13,
  },
  rowLabels: { flex: 1, gap: 2 },
  rowTitle: {
    ...targetFont('Bold'),
    color: colors.ink,
    fontSize: 14.5,
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
  rowValue: {
    ...targetFont('Regular'),
    fontSize: 13,
    includeFontPadding: false,
    textTransform: 'uppercase',
    fontVariant: ['tabular-nums'],
  },
  play: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playDisc: {
    width: 37.5,
    height: 37.5,
    borderRadius: 18.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOpticalCenter: { transform: [{ translateX: 1.3 }] },
  pressed: { opacity: 0.65 },
  add: {
    minWidth: 44,
    minHeight: 44,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    flexDirection: 'row',
    minHeight: 44,
    marginBottom: 11,
    alignItems: 'center',
    paddingHorizontal: 13,
    gap: 8,
  },
  fieldLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 },
  fieldText: {
    ...targetFont('Medium'),
    color: colors.ink,
    fontSize: 14.5,
    letterSpacing: -0.12,
    includeFontPadding: false,
  },
  chip: {
    minHeight: 32,
    minWidth: 37,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 17,
  },
  chipText: {
    ...targetFont('Medium'),
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  pickerAnchor: { marginTop: -4 },
  pickerButton: { position: 'absolute', top: 4, left: 0, right: 0, zIndex: 2 },
  pickerClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  pickerInner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  wheelHighlight: {
    position: 'absolute',
    left: 24,
    right: 24,
    height: wheelRow,
    borderRadius: wheelRow / 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#FFFFFF88',
    borderBottomColor: '#00000016',
  },
  wheelText: {
    ...targetFont('Medium', 'Display'),
    fontSize: 18,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  cta: {
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  ctaText: {
    ...targetFont('Semibold'),
    color: playInk,
    fontSize: 14.5,
    letterSpacing: -0.2,
    includeFontPadding: false,
  },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 5 },
});
