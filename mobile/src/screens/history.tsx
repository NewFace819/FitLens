/** Owner: npdwuy. Workout history grouped by week, with this month's numbers on top (#43). */
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { deleteCheckInPhoto } from '../modules/checkin/photo';
import {
  deleteHistoryBatchDurable,
  getHistory,
  getReview,
  type HistoryEntry,
} from '../modules/history/history';
import {
  formatDuration,
  formatKg,
  groupByWeek,
  monthTotals,
  plural,
  totals,
  weekHeading,
} from '../modules/history/history-summary';
import { activityTypes, getActivities } from '../modules/activity/activity';
import { getMarkedDoneSessions, getRhythm } from '../modules/rhythm/rhythm';
import { getWorkout } from '../modules/workouts/schedule';
import { useAppNavigation } from '../navigation';
import { dayLabel, toDateKey, weekStartOf } from '../shared/dates';
import { Button, Screen, TopBar } from '../ui/components';
import { ConfirmDialog } from '../ui/parts';
import { colors, radius, space, type } from '../ui/theme';
import { useStore } from '../ui/use-store';
import StatTile from './history-stat';

export const entryTitle = (entry: HistoryEntry) =>
  entry.workoutTitle ?? getWorkout(entry.workoutId)?.title ?? 'Workout';

function entryDetail(entry: HistoryEntry): string {
  const { volumeKg, sets } = totals([entry]);
  const review = getReview(entry.id);
  return [
    dayLabel(entry.date),
    formatDuration(entry.durationSec),
    volumeKg > 0 ? formatKg(volumeKg) : plural(sets, 'set'),
    review ? `Effort ${review.rpe}/10` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A line that is not a recorded workout: a run or walk, or a plan session marked as done by hand. */
type OtherRow = { id: string; date: string; title: string; detail: string; durationSec: number; activity: boolean };

function otherRows(): OtherRow[] {
  return [
    ...getActivities().map(a => ({
      id: a.id,
      date: a.date,
      title: a.name || activityTypes[a.type],
      detail: [
        dayLabel(a.date),
        formatDuration(a.durationSec),
        a.distanceKm ? `${Math.round(a.distanceKm * 100) / 100} km` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      durationSec: a.durationSec,
      activity: true,
    })),
    ...getMarkedDoneSessions().map(s => ({
      id: s.id,
      date: s.date,
      title: getWorkout(s.workoutId)?.title ?? 'Workout',
      detail: `${dayLabel(s.date)} · Marked as done in your plan`,
      durationSec: 0,
      activity: false,
    })),
  ];
}

function TrashIcon({ color = colors.ink }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 20 20" fill="none">
      <Path
        d="M4.5 6h11M8 6V4.5A1.2 1.2 0 0 1 9.2 3.3h1.6A1.2 1.2 0 0 1 12 4.5V6m2.5 0-.7 9.4a1.5 1.5 0 0 1-1.5 1.4H7.7a1.5 1.5 0 0 1-1.5-1.4L5.5 6"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckIcon() {
  return (
    <Svg width={13} height={13} viewBox="0 0 16 16" fill="none">
      <Path
        d="M3.2 8.4 6.5 11.6 12.8 4.8"
        stroke={colors.white}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HistoryPhotoThumb({ uri }: { uri: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <Image
      source={{ uri }}
      style={styles.thumb}
      resizeMode="cover"
      accessibilityLabel="Check-in photo"
      onError={() => setBroken(true)}
    />
  );
}

export default function HistoryScreen() {
  const nav = useAppNavigation();
  useStore();
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const entries = getHistory();
  const today = toDateKey(new Date());
  const others = otherRows();

  const validSelected = selectedIds.filter(id => entries.some(e => e.id === id));
  const selectedSet = new Set(validSelected);
  const allSelected = entries.length > 0 && validSelected.length === entries.length;

  const enterSelectMode = (initialId?: string) => {
    setSelecting(true);
    setDeleteError('');
    setSelectedIds(initialId ? [initialId] : []);
  };

  const exitSelectMode = () => {
    if (deleting) return;
    setSelecting(false);
    setSelectedIds([]);
    setConfirmOpen(false);
    setDeleteError('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(entries.map(e => e.id));
  };

  const confirmDelete = async () => {
    if (deleting || validSelected.length === 0) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const { removedReviews } = await deleteHistoryBatchDurable(validSelected);
      await Promise.all(
        removedReviews.map(r => (r.photoUri ? deleteCheckInPhoto(r.photoUri) : Promise.resolve())),
      );
      setConfirmOpen(false);
      setSelecting(false);
      setSelectedIds([]);
    } catch {
      setDeleteError('Couldn’t delete selected workouts. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  if (entries.length === 0 && others.length === 0) {
    return (
      <Screen>
        <TopBar title="Workout history" />
        <View style={styles.empty}>
          <Text style={type.h2}>No workouts yet</Text>
          <Text style={type.body}>
            Finish your first workout and it shows up here, with its time, volume and effort.
          </Text>
          {/* popTo returns to the Workout screen this was opened from instead of stacking a second
              one, whose older copy would still show the start list after a workout begins. */}
          <Button title="Start a workout" onPress={() => nav.popTo('Workout')} />
        </View>
      </Screen>
    );
  }

  const month = monthTotals(entries, today);
  const monthOthers = others.filter(row => row.date.startsWith(today.slice(0, 7)));
  const monthWorkouts = month.sessions + monthOthers.filter(row => !row.activity).length;
  const monthActivities = monthOthers.filter(row => row.activity).length;
  const monthSec = month.durationSec + monthOthers.reduce((sum, row) => sum + row.durationSec, 0);
  const counts = (workouts: number, activities: number) =>
    [
      workouts || !activities ? plural(workouts, 'workout') : null,
      activities ? (activities === 1 ? '1 activity' : `${activities} activities`) : null,
    ].filter(Boolean);
  // Selecting is for deleting recorded workouts, so the other lines are left out while it is on.
  const shownOthers = selecting ? [] : others;
  const byWeek = groupByWeek(entries);
  const weeks = [...new Set([...byWeek.map(w => w.weekStart), ...shownOthers.map(row => weekStartOf(row.date))])]
    .sort((a, b) => b.localeCompare(a))
    .map(weekStart => {
      const group = byWeek.find(w => w.weekStart === weekStart);
      const rows = shownOthers.filter(row => weekStartOf(row.date) === weekStart);
      return {
        weekStart,
        workouts: (group?.totals.sessions ?? 0) + rows.filter(row => !row.activity).length,
        activities: rows.filter(row => row.activity).length,
        durationSec: (group?.totals.durationSec ?? 0) + rows.reduce((sum, row) => sum + row.durationSec, 0),
        // Newest day first; on the same day recorded workouts come before the other lines (stable sort).
        lines: [
          ...(group?.entries ?? []).map(entry => ({ date: entry.date, entry, row: null })),
          ...rows.map(row => ({ date: row.date, entry: null, row })),
        ].sort((a, b) => b.date.localeCompare(a.date)),
      };
    });
  const streak = getRhythm(today).streakWeeks;
  const selectFooter = selecting ? (
    <View style={styles.footerBar}>
      <View style={styles.footerBtn}>
        <Button
          title="Cancel"
          variant="secondary"
          disabled={deleting}
          onPress={exitSelectMode}
        />
      </View>
      <View style={styles.footerBtn}>
        <Button
          title={
            validSelected.length > 0
              ? `Delete (${validSelected.length})`
              : 'Delete'
          }
          variant="danger"
          disabled={validSelected.length === 0 || deleting}
          onPress={() => {
            setDeleteError('');
            setConfirmOpen(true);
          }}
        />
      </View>
    </View>
  ) : undefined;

  return (
    <Screen footer={selectFooter}>
      <TopBar
        title={
          selecting
            ? validSelected.length > 0
              ? `${validSelected.length} selected`
              : 'Select workouts'
            : 'Workout history'
        }
        right={
          selecting ? (
            <Pressable
              testID="history-select-all"
              accessibilityRole="button"
              accessibilityLabel={allSelected ? 'Clear all selected' : 'Select all workouts'}
              onPress={toggleSelectAll}
              hitSlop={8}
              style={({ pressed }) => [styles.selectAllPill, pressed && styles.pressed]}
            >
              <Text style={styles.selectAllText}>
                {allSelected ? 'Clear' : 'Select all'}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              testID="history-trash-btn"
              accessibilityRole="button"
              accessibilityLabel="Select workouts to delete"
              onPress={() => enterSelectMode()}
              hitSlop={8}
              style={({ pressed }) => [styles.trashBtn, pressed && styles.pressed]}
            >
              <TrashIcon />
            </Pressable>
          )
        }
      />

      {!selecting ? (
        <View style={styles.card}>
          <Text style={type.eyebrow}>{`Your month in motion · ${month.month}`}</Text>
          <Text style={type.title} accessibilityRole="header">
            {monthWorkouts + monthActivities ? counts(monthWorkouts, monthActivities).join(' · ') : 'A fresh month'}
          </Text>
          {monthWorkouts + monthActivities ? null : (
            <Text style={type.caption}>Your next workout starts this month’s count.</Text>
          )}
          <View style={styles.tiles}>
            <StatTile label="Time well spent" value={formatDuration(monthSec)} />
            <StatTile label="Weight lifted" value={formatKg(month.volumeKg)} />
            <StatTile label="Rhythm streak" value={plural(streak, 'week')} />
          </View>
        </View>
      ) : null}

      {weeks.map(week => (
        <View key={week.weekStart} style={styles.week}>
          <Text style={type.eyebrow}>
            {[
              weekHeading(week.weekStart, today),
              ...counts(week.workouts, week.activities),
              formatDuration(week.durationSec),
            ].join(' · ')}
          </Text>
          {week.lines.map(({ entry, row }) => {
            if (!entry) {
              return (
                <View key={row.id} testID={`history-other-${row.id}`} style={styles.row} accessible>
                  <View style={styles.rowText}>
                    <Text style={type.h3}>{row.title}</Text>
                    <Text style={type.caption}>{row.detail}</Text>
                  </View>
                </View>
              );
            }
            const title = entryTitle(entry);
            const detail = entryDetail(entry);
            const photoUri = getReview(entry.id)?.photoUri;
            const isSelected = selectedSet.has(entry.id);
            return (
              <Pressable
                key={entry.id}
                testID={`history-row-${entry.id}`}
                accessibilityRole={selecting ? 'checkbox' : 'button'}
                accessibilityState={selecting ? { checked: isSelected } : undefined}
                accessibilityLabel={`${title}, ${detail}${entry.stoppedByPain ? ', stopped for pain' : ''}`}
                onPress={() =>
                  selecting
                    ? toggleSelect(entry.id)
                    : nav.navigate('Recap', { history: entry.id })
                }
                onLongPress={() => {
                  if (!selecting) enterSelectMode(entry.id);
                  else toggleSelect(entry.id);
                }}
                style={({ pressed }) => [
                  styles.row,
                  selecting && isSelected && styles.rowSelected,
                  pressed && styles.pressed,
                ]}
              >
                {selecting ? (
                  <View
                    style={[
                      styles.checkbox,
                      isSelected && styles.checkboxChecked,
                    ]}
                  >
                    {isSelected ? <CheckIcon /> : null}
                  </View>
                ) : null}
                <View style={styles.rowText}>
                  <Text style={type.h3}>{title}</Text>
                  <Text style={type.caption}>{detail}</Text>
                  {entry.stoppedByPain ? <Text style={styles.pain}>Stopped for pain</Text> : null}
                </View>
                {photoUri ? <HistoryPhotoThumb uri={photoUri} /> : null}
                {!selecting ? <Text style={styles.chevron}>›</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      <ConfirmDialog
        visible={confirmOpen}
        eyebrow="DELETE WORKOUTS"
        title={
          validSelected.length === 1
            ? 'Delete 1 workout?'
            : `Delete ${validSelected.length} workouts?`
        }
        message="Selected workouts and their check-ins will be permanently removed from your history."
        note={deleteError || undefined}
        cancelLabel="Keep them"
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        tone="danger"
        cancelTestID="history-delete-cancel"
        confirmTestID="history-delete-confirm"
        onCancel={() => {
          if (!deleting) setConfirmOpen(false);
        }}
        onConfirm={confirmDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.md, marginTop: space.xl },
  trashBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectAllPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.line,
  },
  selectAllText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.accent,
  },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  week: { gap: space.xs, marginTop: space.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    marginHorizontal: -space.sm,
    borderRadius: radius.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowSelected: {
    backgroundColor: '#fdf2ee',
    borderBottomColor: '#efc9bb',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: space.md,
  },
  checkboxChecked: {
    borderColor: colors.danger,
    backgroundColor: colors.danger,
  },
  rowText: { flex: 1, gap: 2 },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    marginLeft: space.md,
  },
  pain: { ...type.caption, color: colors.danger },
  chevron: { ...type.h3, color: colors.muted, marginLeft: space.sm },
  pressed: { opacity: 0.7 },
  footerBar: {
    flexDirection: 'row',
    gap: space.sm,
  },
  footerBtn: {
    flex: 1,
  },
});
