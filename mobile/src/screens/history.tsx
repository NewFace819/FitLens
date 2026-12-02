/** Owner: npdwuy. Workout history grouped by week, with this month's numbers on top (#43). */
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { deleteCheckInPhoto } from '../modules/checkin/photo';
import {
  deleteHistoryDurable,
  deleteReviewDurable,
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
import { getRhythm } from '../modules/rhythm/rhythm';
import { getWorkout } from '../modules/workouts/schedule';
import { useAppNavigation } from '../navigation';
import { dayLabel, toDateKey } from '../shared/dates';
import { Button, Screen, TopBar } from '../ui/components';
import { colors, radius, space, type } from '../ui/theme';
import { useStore } from '../ui/use-store';
import StatTile from './history-stat';

type SheetMode = 'menu' | 'confirm-checkin' | 'confirm-workout';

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

function DotsIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
      <Circle cx={3.5} cy={8} r={1.35} fill={colors.ink} />
      <Circle cx={8} cy={8} r={1.35} fill={colors.ink} />
      <Circle cx={12.5} cy={8} r={1.35} fill={colors.ink} />
    </Svg>
  );
}

function PenIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 20 20" fill="none">
      <Path
        d="M13.9 3.6a1.8 1.8 0 0 1 2.5 2.5L7.6 14.9 4 16l1.1-3.6 8.8-8.8Z"
        stroke={colors.accent}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ClearCheckInIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11.6 4.4 16 8.8a1.5 1.5 0 0 1 0 2.1l-4.6 4.6a1.5 1.5 0 0 1-1.1.5H6.5L3.6 13a1.5 1.5 0 0 1 0-2.1l5.9-6.5a1.5 1.5 0 0 1 2.1 0Z"
        stroke={colors.danger}
        strokeWidth={1.65}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M10.5 16h6"
        stroke={colors.danger}
        strokeWidth={1.65}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function TrashIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 20 20" fill="none">
      <Path
        d="M4.5 6h11M8 6V4.5A1.2 1.2 0 0 1 9.2 3.3h1.6A1.2 1.2 0 0 1 12 4.5V6m2.5 0-.7 9.4a1.5 1.5 0 0 1-1.5 1.4H7.7a1.5 1.5 0 0 1-1.5-1.4L5.5 6"
        stroke={colors.danger}
        strokeWidth={1.65}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HistoryPhotoThumb({ uri, small }: { uri: string; small?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <Image
      source={{ uri }}
      style={small ? styles.sheetThumb : styles.thumb}
      resizeMode="cover"
      accessibilityLabel="Check-in photo"
      onError={() => setBroken(true)}
    />
  );
}

export default function HistoryScreen() {
  const nav = useAppNavigation();
  useStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<SheetMode>('menu');
  const [busy, setBusy] = useState(false);
  const [sheetError, setSheetError] = useState('');

  const entries = getHistory();
  const today = toDateKey(new Date());
  const selectedEntry = selectedId ? entries.find(e => e.id === selectedId) ?? null : null;
  const selectedReview = selectedEntry ? getReview(selectedEntry.id) : null;

  const openManage = (entryId: string) => {
    setSelectedId(entryId);
    setMode('menu');
    setSheetError('');
  };

  const closeSheet = () => {
    if (busy) return;
    setSelectedId(null);
    setMode('menu');
    setSheetError('');
  };

  const confirmRemoveCheckIn = async () => {
    if (!selectedEntry || busy) return;
    setBusy(true);
    setSheetError('');
    try {
      const removed = await deleteReviewDurable(selectedEntry.id);
      if (removed?.photoUri) {
        await deleteCheckInPhoto(removed.photoUri);
      }
      setSelectedId(null);
      setMode('menu');
    } catch {
      setSheetError('Couldn’t remove that check-in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteWorkout = async () => {
    if (!selectedEntry || busy) return;
    setBusy(true);
    setSheetError('');
    try {
      const { removedReview } = await deleteHistoryDurable(selectedEntry.id);
      if (removedReview?.photoUri) {
        await deleteCheckInPhoto(removedReview.photoUri);
      }
      setSelectedId(null);
      setMode('menu');
    } catch {
      setSheetError('Couldn’t delete that workout. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (entries.length === 0) {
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
  const streak = getRhythm(today).streakWeeks;
  return (
    <Screen>
      <TopBar title="Workout history" />
      <View style={styles.card}>
        <Text style={type.eyebrow}>{`Your month in motion · ${month.month}`}</Text>
        <Text style={type.title} accessibilityRole="header">
          {month.sessions ? plural(month.sessions, 'workout') : 'A fresh month'}
        </Text>
        {month.sessions ? null : (
          <Text style={type.caption}>Your next workout starts this month’s count.</Text>
        )}
        <View style={styles.tiles}>
          <StatTile label="Time well spent" value={formatDuration(month.durationSec)} />
          <StatTile label="Weight lifted" value={formatKg(month.volumeKg)} />
          <StatTile label="Rhythm streak" value={plural(streak, 'week')} />
        </View>
      </View>

      {groupByWeek(entries).map(week => (
        <View key={week.weekStart} style={styles.week}>
          <Text style={type.eyebrow}>
            {[
              weekHeading(week.weekStart, today),
              plural(week.totals.sessions, 'workout'),
              formatDuration(week.totals.durationSec),
            ].join(' · ')}
          </Text>
          <View style={styles.weekList}>
            {week.entries.map(entry => {
              const title = entryTitle(entry);
              const detail = entryDetail(entry);
              const review = getReview(entry.id);
              const photoUri = review?.photoUri;
              return (
                <View key={entry.id} style={styles.entryCard}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${title}, ${detail}${entry.stoppedByPain ? ', stopped for pain' : ''}`}
                    onPress={() => nav.navigate('Recap', { history: entry.id })}
                    onLongPress={() => openManage(entry.id)}
                    style={({ pressed }) => [styles.entryMain, pressed && styles.pressed]}
                  >
                    <View style={styles.rowText}>
                      <Text style={type.h3}>{title}</Text>
                      <Text style={type.caption}>{detail}</Text>
                      {entry.stoppedByPain ? <Text style={styles.pain}>Stopped for pain</Text> : null}
                    </View>
                    {photoUri ? <HistoryPhotoThumb uri={photoUri} /> : null}
                  </Pressable>
                  <Pressable
                    testID={`history-manage-${entry.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Manage ${title}`}
                    hitSlop={8}
                    onPress={() => openManage(entry.id)}
                    style={({ pressed }) => [styles.moreBtn, pressed && styles.pressed]}
                  >
                    <DotsIcon />
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      ))}

      {selectedEntry ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={closeSheet}
        >
          <View style={styles.sheetBackdrop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close menu"
              style={StyleSheet.absoluteFill}
              onPress={closeSheet}
            />
            <View style={styles.sheetCard}>
              <View style={styles.sheetGrip} />

              <View style={styles.sheetPreview}>
                {selectedReview?.photoUri ? (
                  <HistoryPhotoThumb uri={selectedReview.photoUri} small />
                ) : (
                  <View style={styles.sheetMonogram}>
                    <Text style={styles.sheetMonogramText}>
                      {entryTitle(selectedEntry).slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.sheetPreviewText}>
                  <Text style={type.eyebrow}>{dayLabel(selectedEntry.date)}</Text>
                  <Text style={type.h3} numberOfLines={1}>
                    {entryTitle(selectedEntry)}
                  </Text>
                  <Text style={type.caption}>
                    {selectedReview
                      ? `Checked in · Effort ${selectedReview.rpe}/10`
                      : `${formatDuration(selectedEntry.durationSec)} · No check-in yet`}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={closeSheet}
                  style={styles.sheetClose}
                >
                  <Text style={styles.sheetCloseText}>×</Text>
                </Pressable>
              </View>

              {mode === 'menu' ? (
                <View style={styles.sheetActions}>
                  <Pressable
                    testID="history-action-edit-checkin"
                    accessibilityRole="button"
                    onPress={() => {
                      const id = selectedEntry.id;
                      setSelectedId(null);
                      nav.navigate('CheckIn', { history: id });
                    }}
                    style={({ pressed }) => [styles.actionTile, styles.actionSage, pressed && styles.pressed]}
                  >
                    <View style={[styles.actionIconBox, styles.iconSage]}>
                      <PenIcon />
                    </View>
                    <View style={styles.actionText}>
                      <Text style={styles.actionTitle}>
                        {selectedReview ? 'Edit check-in' : 'Add check-in'}
                      </Text>
                      <Text style={styles.actionSub}>
                        {selectedReview
                          ? 'Update effort, body notes, or photo'
                          : 'Reflect on how this session felt'}
                      </Text>
                    </View>
                  </Pressable>

                  {selectedReview ? (
                    <Pressable
                      testID="history-action-remove-checkin"
                      accessibilityRole="button"
                      onPress={() => {
                        setSheetError('');
                        setMode('confirm-checkin');
                      }}
                      style={({ pressed }) => [styles.actionTile, styles.actionBlush, pressed && styles.pressed]}
                    >
                      <View style={[styles.actionIconBox, styles.iconBlush]}>
                        <ClearCheckInIcon />
                      </View>
                      <View style={styles.actionText}>
                        <Text style={[styles.actionTitle, styles.dangerText]}>Remove check-in</Text>
                        <Text style={styles.actionSub}>
                          Clears effort, notes & photo · keeps workout stats
                        </Text>
                      </View>
                    </Pressable>
                  ) : null}

                  <Pressable
                    testID="history-action-delete-workout"
                    accessibilityRole="button"
                    onPress={() => {
                      setSheetError('');
                      setMode('confirm-workout');
                    }}
                    style={({ pressed }) => [styles.actionTile, styles.actionDanger, pressed && styles.pressed]}
                  >
                    <View style={[styles.actionIconBox, styles.iconBlush]}>
                      <TrashIcon />
                    </View>
                    <View style={styles.actionText}>
                      <Text style={[styles.actionTitle, styles.dangerText]}>Delete workout</Text>
                      <Text style={styles.actionSub}>
                        Removes this session from your history
                      </Text>
                    </View>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.confirmBox}>
                  <View style={styles.confirmPill}>
                    <Text style={styles.confirmPillText}>
                      {mode === 'confirm-checkin' ? 'REMOVE CHECK-IN' : 'DELETE WORKOUT'}
                    </Text>
                  </View>
                  <Text style={styles.confirmTitle}>
                    {mode === 'confirm-checkin'
                      ? 'Remove this check-in?'
                      : 'Delete this workout?'}
                  </Text>
                  <Text style={styles.confirmBody}>
                    {mode === 'confirm-checkin'
                      ? 'Your effort rating, body notes, and check-in photo will be cleared. Your workout sets stay in history.'
                      : 'This workout session and its check-in will be removed from your history.'}
                  </Text>
                  {sheetError ? <Text style={styles.pain}>{sheetError}</Text> : null}
                  <View style={styles.confirmRow}>
                    <Pressable
                      testID="history-confirm-cancel"
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => {
                        setSheetError('');
                        setMode('menu');
                      }}
                      style={({ pressed }) => [styles.confirmBtn, styles.confirmCancel, pressed && styles.pressed]}
                    >
                      <Text style={styles.confirmCancelText}>Keep it</Text>
                    </Pressable>
                    <Pressable
                      testID="history-confirm-destructive"
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={
                        mode === 'confirm-checkin'
                          ? confirmRemoveCheckIn
                          : confirmDeleteWorkout
                      }
                      style={({ pressed }) => [
                        styles.confirmBtn,
                        styles.confirmDanger,
                        busy && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.confirmDangerText}>
                        {busy
                          ? 'Removing…'
                          : mode === 'confirm-checkin'
                            ? 'Remove'
                            : 'Delete'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          </View>
        </Modal>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: space.md, marginTop: space.xl },
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
  },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  week: { gap: space.sm, marginTop: space.xl },
  weekList: { gap: space.sm },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    gap: space.sm,
  },
  entryMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  rowText: { flex: 1, gap: 2 },
  thumb: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    marginLeft: space.sm,
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pain: { ...type.caption, color: colors.danger },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.5 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: '#18382c66',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 14,
  },
  sheetGrip: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#c8d1be',
    marginBottom: 2,
  },
  sheetPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 12,
  },
  sheetThumb: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sheetMonogram: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetMonogramText: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.accent,
  },
  sheetPreviewText: { flex: 1, gap: 2 },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
    lineHeight: 20,
  },
  sheetActions: { gap: 10 },
  actionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  actionSage: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
  },
  actionBlush: {
    backgroundColor: '#fdf4f1',
    borderColor: '#f0cbbf',
  },
  actionDanger: {
    backgroundColor: '#fae9e4',
    borderColor: '#e8bdb0',
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSage: {
    backgroundColor: colors.accentSoft,
  },
  iconBlush: {
    backgroundColor: colors.blushSoft,
  },
  actionText: { flex: 1, gap: 2 },
  actionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink,
  },
  actionSub: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 17,
  },
  dangerText: {
    color: colors.danger,
  },
  confirmBox: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 10,
  },
  confirmPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.blushSoft,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  confirmPillText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    color: colors.danger,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.ink,
  },
  confirmBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  confirmBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmCancel: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.line,
  },
  confirmCancelText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.ink,
  },
  confirmDanger: {
    backgroundColor: colors.danger,
  },
  confirmDangerText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
});
