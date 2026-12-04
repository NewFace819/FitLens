import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  EMPTY_FILTER,
  LEVELS,
  LEVEL_LABEL,
  equipmentLabel,
  filterOptions,
  isFilterActive,
  muscleLabel,
  toggleIn,
  type ExerciseFilter,
  type Filterable,
} from '../modules/workouts/exercise-filter';
import type { Level } from '../modules/workouts/types';
import { Chip } from './parts';
import { colors, levelColors } from './theme';

/** "Easy / Medium / Hard" pill, coloured by difficulty. Used on exercise rows and routine cards. */
export function LevelBadge({ level, testID }: { level: Level | null; testID?: string }) {
  if (!level) return null;
  const c = levelColors[level];
  return (
    <View testID={testID} style={[styles.badge, { backgroundColor: c.bg }]} accessible accessibilityLabel={`Difficulty: ${LEVEL_LABEL[level]}`}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{LEVEL_LABEL[level]}</Text>
    </View>
  );
}

function LevelChip({ level, selected, onPress, testID }: { level: Level; selected: boolean; onPress: () => void; testID?: string }) {
  const c = levelColors[level];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.levelChip, { borderColor: c.bar }, selected && { backgroundColor: c.bg }]}
    >
      <View style={[styles.dot, { backgroundColor: c.bar }]} />
      <Text style={[styles.levelChipText, selected && { color: c.fg }]}>{LEVEL_LABEL[level]}</Text>
    </Pressable>
  );
}

/**
 * Search box plus filter chips (level, muscle, equipment, "safe for me"). Controlled: the caller
 * keeps the filter and runs `filterExercises` / `matchesFilter` on its list.
 */
export function ExerciseFilterBar({
  items,
  value,
  onChange,
  shown,
  noun = 'exercises',
  canFilterSafe = false,
  searchTestID,
  searchPlaceholder = 'Search exercises...',
}: {
  items: readonly Filterable[];
  value: ExerciseFilter;
  onChange: (next: ExerciseFilter) => void;
  shown: number;
  noun?: string;
  /** Show the "Safe for me" chip (the user has areas to avoid or recent pain). */
  canFilterSafe?: boolean;
  searchTestID?: string;
  searchPlaceholder?: string;
}) {
  const options = filterOptions(items);
  const [moreOpen, setMoreOpen] = useState(false);
  // Keep the rows open while one of their filters is on, so an active filter is never hidden.
  const showMore = moreOpen || value.muscles.length > 0 || value.equipment.length > 0;
  const set = (patch: Partial<ExerciseFilter>) => onChange({ ...value, ...patch });
  return (
    <View style={styles.wrap}>
      <TextInput
        testID={searchTestID}
        style={styles.input}
        placeholder={searchPlaceholder}
        placeholderTextColor={colors.muted}
        value={value.query}
        onChangeText={query => set({ query })}
        accessibilityLabel={searchPlaceholder.replace('...', '')}
      />
      <Text style={styles.rowLabel}>Difficulty</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
        {LEVELS.map(l => (
          <LevelChip key={l} testID={`filter-level-${l}`} level={l} selected={value.levels.includes(l)} onPress={() => set({ levels: toggleIn(value.levels, l) })} />
        ))}
        {canFilterSafe && (
          <Chip testID="filter-safe" label="Safe for me" selected={value.safeOnly} onPress={() => set({ safeOnly: !value.safeOnly })} />
        )}
      </ScrollView>
      <Pressable
        testID="filter-more"
        accessibilityRole="button"
        accessibilityState={{ expanded: showMore }}
        onPress={() => setMoreOpen(open => !open)}
        style={styles.more}
      >
        <Text style={styles.moreText}>{showMore ? 'Fewer filters ▴' : 'Muscle, equipment ▾'}</Text>
      </Pressable>
      {showMore && (
        <>
          <Text style={styles.rowLabel}>Muscle</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
            {options.muscles.map(m => (
              <Chip key={m} testID={`filter-muscle-${m}`} label={muscleLabel(m)} selected={value.muscles.includes(m)} onPress={() => set({ muscles: toggleIn(value.muscles, m) })} />
            ))}
          </ScrollView>
          <Text style={styles.rowLabel}>Equipment I have</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} keyboardShouldPersistTaps="handled">
            {options.equipment.map(e => (
              <Chip key={e} testID={`filter-equipment-${e}`} label={equipmentLabel(e)} selected={value.equipment.includes(e)} onPress={() => set({ equipment: toggleIn(value.equipment, e) })} />
            ))}
          </ScrollView>
        </>
      )}
      <View style={styles.footer}>
        <Text style={styles.count} testID="filter-count" accessibilityLiveRegion="polite">
          {shown} of {items.length} {noun}
        </Text>
        {isFilterActive(value) && (
          <Pressable testID="filter-clear" accessibilityRole="button" onPress={() => onChange(EMPTY_FILTER)}>
            <Text style={styles.clear}>Clear filters</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.white, padding: 12, fontSize: 15, color: colors.ink },
  rowLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1.2, color: colors.muted, textTransform: 'uppercase', marginTop: 4 },
  row: { flexDirection: 'row', gap: 8, paddingRight: 8 },
  levelChip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.white },
  levelChipText: { fontSize: 13, fontWeight: '800', color: colors.ink },
  dot: { width: 10, height: 10, borderRadius: 5 },
  more: { alignSelf: 'flex-start', paddingVertical: 4 },
  moreText: { fontSize: 13, fontWeight: '800', color: colors.accent },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24 },
  count: { fontSize: 12, fontWeight: '700', color: colors.muted },
  clear: { fontSize: 13, fontWeight: '800', color: colors.accent, textDecorationLine: 'underline', paddingVertical: 4 },
  badge: { alignSelf: 'flex-start', borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9 },
  badgeText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
});
