import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { AppStore, ExerciseInfo, Region, Workout } from '../modules/workouts/types';
import { SAFETY_NOTICE } from '../shared/safety';
import { Button, ConfirmDialog, Heading, Sheet } from '../ui/parts';
import ExerciseGuideButton from '../ui/exercise-guide';
import WorkoutDetailScreen, { type CautionRegions } from './WorkoutDetailScreen';
import { colors } from '../ui/theme';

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
  const [query, setQuery] = useState('');
  const [pendingExercise, setPendingExercise] = useState<{
    ex: ExerciseInfo;
    summary: string | null;
  } | null>(null);
  const refresh = useCallback(() => setWorkouts(store.listWorkouts()), [store]);

  const exercises = onStartExercise ? store.listExercises() : [];
  const trimmedQuery = query.trim().toLowerCase();
  const filteredExercises = trimmedQuery
    ? exercises.filter(
      ex =>
        ex.name.toLowerCase().includes(trimmedQuery) ||
        ex.equipment.some(eq => eq.toLowerCase().includes(trimmedQuery)),
    )
    : exercises;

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
  const row = (w: Workout) => (
    <View key={w.id} style={styles.card}>
      <Pressable
        testID={`workout-${w.id}`}
        accessibilityRole="button"
        onPress={() => (onOpenWorkout ? onOpenWorkout(w.id) : setDetail(w.id))}
      >
        <Text style={styles.title}>{w.title}</Text>
        <Text style={styles.meta}>
          {w.items.length} {w.items.length === 1 ? 'exercise' : 'exercises'} · about {store.estimateMinutes(w)} min
        </Text>
      </Pressable>
    </View>
  );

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
              setQuery('');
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
      {mine.length > 0 && <Text style={styles.section}>Your workouts</Text>}
      {mine.map(row)}
      <Text style={styles.section}>Routines</Text>
      {templates.map(row)}
      {onStartExercise && (
        <Sheet
          visible={pickerOpen}
          title="Quick exercise"
          onClose={() => setPickerOpen(false)}
        >
          <TextInput
            testID="quick-exercise-search"
            style={styles.input}
            placeholder="Search exercises..."
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Search exercises"
          />
          <ScrollView style={styles.pickerList} keyboardShouldPersistTaps="handled">
            {filteredExercises.map(ex => {
              const warn = exerciseCaution(ex, exerciseCautionRegions);
              const choose = () => {
                setPickerOpen(false);
                setPendingExercise({ ex, summary: warn ? warn.summary : null });
              };
              return (
                <View key={ex.id} style={styles.pickerRow}>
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
  pickerList: { maxHeight: 360, marginTop: 10 },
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
