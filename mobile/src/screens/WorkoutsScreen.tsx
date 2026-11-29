import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import type { AppStore, ExerciseInfo, Region, Workout } from '../modules/workouts/types';
import { Button, Heading, Sheet } from '../ui/parts';
import WorkoutDetailScreen from './WorkoutDetailScreen';
import { colors } from '../ui/theme';

export function pickRandomExercise(
  exercises: ExerciseInfo[],
  avoidRegions: Region[] = [],
  rand: () => number = Math.random,
): ExerciseInfo | null {
  if (!exercises.length) return null;
  const avoid = new Set(avoidRegions);
  const safe = avoid.size
    ? exercises.filter(ex => !ex.regions.some(r => avoid.has(r)))
    : exercises;
  const pool = safe.length ? safe : exercises;
  return pool[Math.floor(rand() * pool.length)] ?? pool[0];
}

export default function WorkoutsScreen({
  store,
  onStart,
  onStartExercise,
  avoidRegions = [],
}: {
  store: AppStore;
  onStart?: (workoutId: string) => void;
  onStartExercise?: (exerciseId: string) => void;
  avoidRegions?: Region[];
}) {
  const [workouts, setWorkouts] = useState<Workout[]>(() => store.listWorkouts());
  const [detail, setDetail] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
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

  const startRandom = () => {
    if (!onStartExercise) return;
    const picked = pickRandomExercise(exercises, avoidRegions);
    if (picked) onStartExercise(picked.id);
  };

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
    setDetail(w.id); // open it straight away so exercises can be added
  };

  const mine = workouts.filter(w => w.source === 'custom');
  const templates = workouts.filter(w => w.source === 'template');
  const row = (w: Workout) => (
    <View key={w.id} style={styles.card}>
      <Pressable testID={`workout-${w.id}`} accessibilityRole="button" onPress={() => setDetail(w.id)}>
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
          <Text style={styles.title}>Quick 1 exercise</Text>
          <Text style={styles.meta}>
            Jump straight into one exercise without creating a routine.
          </Text>
          <View style={styles.quickActions}>
            <View style={styles.quickBtn}>
              <Button
                label="Pick exercise"
                onPress={() => {
                  setQuery('');
                  setPickerOpen(true);
                }}
                testID="quick-pick-exercise"
              />
            </View>
            <View style={styles.quickBtn}>
              <Button
                kind="secondary"
                label="Surprise me"
                onPress={startRandom}
                testID="quick-random-exercise"
              />
            </View>
          </View>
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
          title="Quick 1 exercise"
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
            {filteredExercises.map(ex => (
              <Pressable
                key={ex.id}
                testID={`quick-ex-${ex.id}`}
                accessibilityRole="button"
                onPress={() => {
                  setPickerOpen(false);
                  onStartExercise(ex.id);
                }}
                style={styles.pickerRow}
              >
                <Text style={styles.title}>{ex.name}</Text>
                <Text style={styles.meta}>
                  {ex.defaults.sets} × {ex.defaults.reps} ·{' '}
                  {ex.equipment.length ? ex.equipment.join(', ') : 'No equipment'}
                </Text>
              </Pressable>
            ))}
            {filteredExercises.length === 0 && (
              <Text style={styles.meta}>No exercises match your search.</Text>
            )}
          </ScrollView>
        </Sheet>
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
  quickActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  quickBtn: { flex: 1 },
  pickerList: { maxHeight: 360, marginTop: 10 },
  pickerRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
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
});
