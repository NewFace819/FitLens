import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { AppStore, ExerciseInfo, Region, Workout } from '../modules/workouts/types';
import { SAFETY_NOTICE } from '../shared/safety';
import { Button, ConfirmDialog, Heading, Sheet } from '../ui/parts';
import ExerciseGuideButton from '../ui/exercise-guide';
import WorkoutDetailScreen, { type CautionRegions } from './WorkoutDetailScreen';
import { ExerciseFilterBar, LevelBadge } from '../ui/exercise-filter-bar';
import {
  EMPTY_FILTER,
  filterExercises,
  isFilterActive,
  matchesFilter,
  workoutFilterable,
  type ExerciseFilter,
} from '../modules/workouts/exercise-filter';
import { colors, levelEdge } from '../ui/theme';

export type ExerciseCautionRegions = {
  profile?: readonly Region[];
  recentPain?: readonly Region[];
};

const REGION_NAME: Record<Region, string> = {
  knees: 'knees',
  back: 'lower back',
  wrists: 'wrists',
  shoulders: 'shoulders',
  ankles: 'ankles',
  hips: 'hips',
};

export function exerciseCaution(
  ex: Pick<ExerciseInfo, 'regions'>,
  caution?: ExerciseCautionRegions,
): { summary: string; detail: string } | null {
  const painSet = new Set(caution?.recentPain ?? []);
  const profileSet = new Set(caution?.profile ?? []);
  const hitPain = ex.regions.filter(r => painSet.has(r));
  const hitProfile = ex.regions.filter(r => profileSet.has(r));
  const hitAll = [...new Set([...hitPain, ...hitProfile])];
  if (!hitAll.length) return null;
  const names = hitAll.map(r => REGION_NAME[r]).join(', ');
  const source =
    hitPain.length && hitProfile.length
      ? 'recent pain & areas to avoid'
      : hitPain.length
        ? 'recent pain'
        : 'areas to avoid';
  return {
    summary: `Puts strain on your ${names} (${source})`,
    detail: `This exercise puts strain on your ${names} (${source}).`,
  };
}

export default function WorkoutsScreen({
  store,
  onOpenWorkout,
  onStart,
  onStartExercise,
  cautionRegions,
  exerciseCautionRegions,
}: {
  store: AppStore;
  onOpenWorkout?: (workoutId: string) => void;
  onStart?: (workoutId: string) => void;
  onStartExercise?: (exerciseId: string) => void;
  cautionRegions?: CautionRegions;
  exerciseCautionRegions?: ExerciseCautionRegions;
}) {
  const [workouts, setWorkouts] = useState<Workout[]>(() => store.listWorkouts());
  const [detail, setDetail] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [filter, setFilter] = useState<ExerciseFilter>(EMPTY_FILTER);
  const [routineFilter, setRoutineFilter] = useState<ExerciseFilter>(EMPTY_FILTER);
  const [routineFilterOpen, setRoutineFilterOpen] = useState(false);
  const [pendingExercise, setPendingExercise] = useState<{
    ex: ExerciseInfo;
    summary: string | null;
  } | null>(null);
  const refresh = useCallback(() => setWorkouts(store.listWorkouts()), [store]);

  const catalog = store.listExercises();
  const exerciseById = new Map(catalog.map(ex => [ex.id, ex] as const));
  const exercises = onStartExercise ? catalog : [];
  const exerciseAvoid = [...(exerciseCautionRegions?.profile ?? []), ...(exerciseCautionRegions?.recentPain ?? [])];
  const routineAvoid = [...(cautionRegions?.profile ?? []), ...(cautionRegions?.recentPain ?? [])];
  const filteredExercises = filterExercises(exercises, filter, exerciseAvoid);

  const create = () => {
    const title = name.trim();
    if (!title) {
      setMessage('Give your workout a name first.');
      return;
    }
    const w = store.createWorkout({ title });
    if (!w) {
      setMessage('Couldn’t keep this workout. Please try again.');
      return;
    }
    setName('');
    setMessage('');
    refresh();
    if (onOpenWorkout) onOpenWorkout(w.id);
    else setDetail(w.id); // open it straight away so exercises can be added
  };

  const mine = workouts.filter(w => w.source === 'custom');
  const templates = workouts.filter(w => w.source === 'template');
  const described = new Map(workouts.map(w => [w.id, workoutFilterable(w, exerciseById)] as const));
  const matches = (w: Workout) => matchesFilter(described.get(w.id)!, routineFilter, routineAvoid);
  const shownMine = mine.filter(matches);
  const shownTemplates = templates.filter(matches);
  const row = (w: Workout) => {
    const level = described.get(w.id)?.level ?? null;
    return (
      <View key={w.id} style={[styles.card, levelEdge(level)]}>
        <Pressable
          testID={`workout-${w.id}`}
          accessibilityRole="button"
          onPress={() => (onOpenWorkout ? onOpenWorkout(w.id) : setDetail(w.id))}
          style={styles.cardMain}
        >
          <Text style={styles.title}>{w.title}</Text>
          <Text style={styles.meta}>
            {w.items.length} {w.items.length === 1 ? 'exercise' : 'exercises'} · about {store.estimateMinutes(w)} min
          </Text>
          <LevelBadge level={level} testID={`workout-level-${w.id}`} />
        </Pressable>
      </View>
    );
  };

  if (detail !== null) {
    return (
      <WorkoutDetailScreen
        store={store}
        workoutId={detail}
        onStart={onStart}
        cautionRegions={cautionRegions}
        onBack={() => {
          setDetail(null);
          refresh();
        }}
        onDeleted={() => {
          setDetail(null);
          setMessage('Workout deleted.');
          refresh();
        }}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Heading eyebrow="FITLENS / WORKOUTS" title="Find your next move" />
      {onStartExercise && (
        <View style={styles.quickCard}>
          <Text style={styles.title}>Quick exercise</Text>
          <Text style={styles.meta}>
            Jump straight into one exercise without creating a routine.
          </Text>
          <Button
            label="Pick exercise"
            onPress={() => {
              setFilter(EMPTY_FILTER);
              setPickerOpen(true);
            }}
            testID="quick-pick-exercise"
          />
        </View>
      )}
      <View style={styles.create}>
        <TextInput
          testID="workout-name"
          style={styles.input}
          placeholder="e.g. My Sunday session"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={setName}
          maxLength={40}
          accessibilityLabel="Workout name"
        />
        <Button label="Create workout" onPress={create} testID="create-workout" />
      </View>
      <Text style={styles.status} accessibilityLiveRegion="polite" testID="workouts-status">
        {message}
      </Text>
      <Pressable
        testID="routine-filter-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: routineFilterOpen }}
        onPress={() => setRoutineFilterOpen(open => !open)}
        style={styles.filterToggle}
      >
        <Text style={styles.filterToggleText}>
          {routineFilterOpen ? 'Hide filters' : isFilterActive(routineFilter) ? 'Filters on' : 'Filter workouts'}
        </Text>
      </Pressable>
      {routineFilterOpen && (
        <ExerciseFilterBar
          items={[...described.values()]}
          value={routineFilter}
          onChange={setRoutineFilter}
          shown={shownMine.length + shownTemplates.length}
          noun="workouts"
          canFilterSafe={routineAvoid.length > 0}
          searchPlaceholder="Search workouts..."
          searchTestID="routine-search"
        />
      )}
      {shownMine.length > 0 && <Text style={styles.section}>Your workouts</Text>}
      {shownMine.map(row)}
      <Text style={styles.section}>Routines</Text>
      {shownTemplates.map(row)}
      {shownMine.length + shownTemplates.length === 0 && (
        <Text style={styles.meta} testID="routine-empty">No workouts match these filters.</Text>
      )}
      {onStartExercise && (
        <Sheet
          visible={pickerOpen}
          title="Quick exercise"
          onClose={() => setPickerOpen(false)}
        >
          <ExerciseFilterBar
            items={exercises.map(ex => ({ name: ex.name, level: ex.level, muscles: ex.muscles, equipment: ex.equipment, regions: ex.regions }))}
            value={filter}
            onChange={setFilter}
            shown={filteredExercises.length}
            canFilterSafe={exerciseAvoid.length > 0}
            searchTestID="quick-exercise-search"
          />
          <ScrollView style={styles.pickerList} keyboardShouldPersistTaps="handled">
            {filteredExercises.map(ex => {
              const warn = exerciseCaution(ex, exerciseCautionRegions);
              const choose = () => {
                setPickerOpen(false);
                setPendingExercise({ ex, summary: warn ? warn.summary : null });
              };
              return (
                <View key={ex.id} style={[styles.pickerRow, levelEdge(ex.level), styles.edgePad]}>
                  <Pressable
                    testID={`quick-ex-${ex.id}`}
                    accessibilityRole="button"
                    onPress={choose}
                    style={styles.pickerRowMain}
                  >
                    <Text style={styles.title}>{ex.name}</Text>
                    <Text style={styles.meta}>
                      {ex.defaults.sets} × {ex.defaults.reps} ·{' '}
                      {ex.equipment.length ? ex.equipment.join(', ') : 'No equipment'}
                    </Text>
                    <LevelBadge level={ex.level} testID={`quick-level-${ex.id}`} />
                    {warn && (
                      <Text style={styles.caution} testID={`quick-caution-${ex.id}`}>
                        ⚠ {warn.summary}
                      </Text>
                    )}
                  </Pressable>
                  <ExerciseGuideButton exerciseId={ex.id} testID={`quick-guide-${ex.id}`} />
                </View>
              );
            })}
            {filteredExercises.length === 0 && (
              <Text style={styles.meta}>No exercises match your search.</Text>
            )}
          </ScrollView>
        </Sheet>
      )}
      {onStartExercise && (
        <ConfirmDialog
          visible={pendingExercise !== null}
          eyebrow={pendingExercise?.summary ? 'HEADS UP' : 'QUICK EXERCISE'}
          title={
            pendingExercise?.summary
              ? 'Heads up for your body'
              : (pendingExercise?.ex.name ?? '')
          }
          message={
            pendingExercise
              ? pendingExercise.summary
                ? `${pendingExercise.ex.name} ${pendingExercise.summary.toLowerCase()}.`
                : `${pendingExercise.ex.defaults.sets} sets · ${pendingExercise.ex.defaults.reps} · ${
                    pendingExercise.ex.equipment.length
                      ? pendingExercise.ex.equipment.join(', ')
                      : 'No equipment'
                  }`
              : ''
          }
          note={
            pendingExercise?.summary
              ? SAFETY_NOTICE
              : 'Ready to start? You can adjust sets and reps once the workout begins.'
          }
          cancelLabel="Cancel"
          confirmLabel={pendingExercise?.summary ? 'Start anyway' : 'Start workout'}
          tone="caution"
          cancelTestID="quick-caution-cancel"
          confirmTestID="quick-caution-confirm"
          onCancel={() => {
            setPendingExercise(null);
            setPickerOpen(true);
          }}
          onConfirm={() => {
            const ex = pendingExercise?.ex;
            setPendingExercise(null);
            if (ex) onStartExercise(ex.id);
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, paddingBottom: 40, gap: 10 },
  quickCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: '#e0e6d6',
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  pickerList: { height: 260, marginTop: 10 },
  cardMain: { gap: 4 },
  edgePad: { paddingLeft: 10 },
  filterToggle: { alignSelf: 'flex-start', paddingVertical: 6 },
  filterToggleText: { fontSize: 13, fontWeight: '800', color: colors.accent, textDecorationLine: 'underline' },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pickerRowMain: { flex: 1 },
  create: { gap: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.white,
    padding: 12,
    fontSize: 15,
    color: colors.ink,
  },
  status: { minHeight: 20, fontSize: 13, fontWeight: '700', color: '#51705f' },
  section: { fontSize: 13, fontWeight: '900', letterSpacing: 1.5, color: colors.muted, marginTop: 8 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: '#e0e6d6', borderRadius: 20, padding: 14 },
  title: { fontSize: 16, fontWeight: '900', color: colors.ink },
  meta: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 2 },
  caution: { fontSize: 12, fontWeight: '800', color: '#9e472a', marginTop: 4 },
});
