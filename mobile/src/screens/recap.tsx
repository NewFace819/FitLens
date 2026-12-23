/** Owner: npdwuy. One workout's recap in the prototype's review style, plus its month (#43). */
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { getCheckInContext } from '../modules/checkin/checkin';
import { regionList } from '../modules/checkin/next-week';
import { deleteCheckInPhoto, shareCheckInToFacebook } from '../modules/checkin/photo';
import { effortLevel } from '../modules/checkin/review-model';
import {
  deleteHistoryBatchDurable,
  deleteReviewDurable,
  type SetRecord,
} from '../modules/history/history';
import {
  countLabels,
  formatDuration,
  formatKg,
  plural,
  totals,
} from '../modules/history/history-summary';
import { getMonthInMotion } from '../modules/history/month';
import { getRhythm } from '../modules/rhythm/rhythm';
import { goHome, useAppNavigation, useAppRoute } from '../navigation';
import { dayLabel, shortDate } from '../shared/dates';
import { Button, Divider, Screen, TopBar } from '../ui/components';
import { ConfirmDialog } from '../ui/parts';
import { colors, effortColors, radius, space, type } from '../ui/theme';
import { useStore } from '../ui/use-store';
import StatTile from './history-stat';

function timeLabel(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function setLabel(set: SetRecord): string {
  if (set.durationSec !== undefined) return timeLabel(set.durationSec);
  // A bodyweight set is saved as 0 kg; say it the way the workout's "last time" column does.
  return `${set.kg ? `${set.kg} kg` : 'Body weight'} · ${plural(set.reps, 'rep')}`;
}

function RecapPhoto({ uri }: { uri: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <View style={styles.photoWrap}>
      <Image
        source={{ uri }}
        style={styles.photo}
        resizeMode="cover"
        accessibilityLabel="Check-in photo"
        onError={() => setBroken(true)}
      />
    </View>
  );
}

function TrashIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 20 20" fill="none">
      <Path
        d="M4.5 6h11M8 6V4.5A1.2 1.2 0 0 1 9.2 3.3h1.6A1.2 1.2 0 0 1 12 4.5V6m2.5 0-.7 9.4a1.5 1.5 0 0 1-1.5 1.4H7.7a1.5 1.5 0 0 1-1.5-1.4L5.5 6"
        stroke={colors.ink}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function RecapScreen() {
  const nav = useAppNavigation();
  const historyId = useAppRoute<'Recap'>().params?.history;
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<null | 'checkin' | 'workout'>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  useStore();
  const recap = historyId ? getCheckInContext(historyId) : null;
  if (!recap) {
    return (
      <Screen>
        <TopBar title="Workout recap" />
        <View style={styles.stack}>
          <Text style={type.body}>We couldn’t find this session. It may have been removed.</Text>
          <Button title="See all workouts" variant="secondary" onPress={() => nav.popTo('History')} />
        </View>
      </Screen>
    );
  }

  const { entry, existing } = recap;
  // Ask where it hurt only until the check-in says so.
  const painAreas = existing?.discomfortRegions ?? [];
  const session = totals([entry]);
  const month = getMonthInMotion(entry.date);
  const streak = getRhythm().streakWeeks;
  const shareToFacebook = async () => {
    if (sharing || !existing) return;
    setSharing(true);
    setShareError('');
    try {
      await shareCheckInToFacebook({
        title: recap.title,
        dateLabel: shortDate(entry.date),
        durationMin: Math.max(1, Math.floor(entry.durationSec / 60)),
        setCount: recap.setCount,
        exerciseCount: recap.exercises.length,
        rpe: existing.rpe,
        effortName: effortLevel(existing.rpe).name,
        effortColor: effortColors[existing.rpe - 1],
        headline: entry.stoppedByPain ? 'Taking care of my body.' : 'A little stronger.',
        photoUri: existing.photoUri ?? null,
      });
    } catch {
      setShareError('Couldn’t open Facebook share. Please try again.');
    } finally {
      setSharing(false);
    }
  };
  const confirmDelete = async () => {
    if (deleting || !deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      if (deleteTarget === 'checkin') {
        const removed = await deleteReviewDurable(entry.id);
        if (removed?.photoUri) await deleteCheckInPhoto(removed.photoUri);
        setDeleteTarget(null);
      } else {
        const { removedReviews } = await deleteHistoryBatchDurable([entry.id]);
        await Promise.all(
          removedReviews.map(r => (r.photoUri ? deleteCheckInPhoto(r.photoUri) : Promise.resolve())),
        );
        setDeleteTarget(null);
        nav.popTo('History');
      }
    } catch {
      setDeleteError('Couldn’t delete right now. Please try again.');
    } finally {
      setDeleting(false);
    }
  };
  const setsByExercise = new Map<string, SetRecord[]>();
  for (const set of entry.sets) {
    const sets = setsByExercise.get(set.exerciseId);
    if (sets) sets.push(set);
    else setsByExercise.set(set.exerciseId, [set]);
  }

  return (
    <Screen footer={<Button title="Done" trailing="✓" onPress={() => goHome(nav)} />}>
      <TopBar
        title="Workout recap"
        right={
          <Pressable
            testID="recap-trash-btn"
            accessibilityRole="button"
            accessibilityLabel="Delete workout"
            hitSlop={8}
            onPress={() => {
              setDeleteError('');
              setDeleteTarget('workout');
            }}
            style={({ pressed }) => [styles.trashBtn, pressed && styles.pressed]}
          >
            <TrashIcon />
          </Pressable>
        }
      />
      <View style={styles.stack}>
        <Text style={type.eyebrow}>{dayLabel(entry.date)}</Text>
        <Text style={type.title} accessibilityRole="header">{recap.title}</Text>
        {entry.stoppedByPain ? (
          <Text style={[styles.status, styles.pain]}>
            {painAreas.length
              ? `Stopped for pain: ${regionList(painAreas)}. Rest, and don’t train through it.`
              : 'Stopped for pain. Rest, and tell us where it hurt in the check-in.'}
          </Text>
        ) : (
          <Text style={[styles.status, styles.done]}>✓ Complete</Text>
        )}
      </View>

      {existing?.photoUri ? <RecapPhoto uri={existing.photoUri} /> : null}

      {/* The card says "Check-in complete" and shows the effort, so it needs a real check-in. */}
      {existing ? (
        <Button
          title={sharing ? 'Preparing card…' : 'Share to Facebook'}
          trailing="↗"
          disabled={sharing}
          style={styles.facebookBtn}
          onPress={shareToFacebook}
        />
      ) : null}
      {shareError ? <Text style={[type.caption, styles.shareError]}>{shareError}</Text> : null}

      <View style={styles.tiles}>
        <StatTile
          label="Total weight lifted"
          value={formatKg(session.volumeKg)}
          note={session.volumeKg > 0
            ? 'Weight × reps, added up across every set'
            : 'Bodyweight and timed sets add no volume'}
        />
        <StatTile label="Time for you" value={formatDuration(entry.durationSec)} />
        <StatTile label="Showing up" value={plural(recap.setCount, 'set')} note={plural(recap.exercises.length, 'exercise')} />
        <StatTile
          label="Effort"
          value={existing ? `${existing.rpe}/10` : '—'}
          note={existing ? effortLevel(existing.rpe).name : 'Not checked in yet'}
        />
      </View>

      {recap.exercises.length ? <Text style={[type.h2, styles.section]}>Your sets</Text> : null}
      {recap.exercises.map(exercise => (
        <View key={exercise.id} style={styles.exercise}>
          <Text style={type.h3}>{exercise.name}</Text>
          {setsByExercise.get(exercise.id)?.map((set, index) => (
            <Text key={index} style={type.body}>
              {`Set ${index + 1} · ${setLabel(set)}`}
            </Text>
          ))}
        </View>
      ))}

      <View style={[styles.month, styles.section]}>
        <Text style={type.eyebrow}>{`Your month in motion · ${month.month}`}</Text>
        <Text style={type.h2}>{countLabels(month.workouts, month.activities).join(' · ')}</Text>
        <Text style={type.body}>
          {`${formatDuration(month.durationSec)} well spent · ${formatKg(month.volumeKg)} lifted`}
        </Text>
        <Text style={type.caption}>{`Current rhythm streak: ${plural(streak, 'week')}`}</Text>
      </View>

      <Divider />
      <Button
        title={existing ? 'Edit check-in' : 'Add check-in'}
        variant="secondary"
        style={{ marginTop: space.sm }}
        onPress={() => nav.navigate('CheckIn', { history: entry.id })}
      />
      {existing ? (
        <Button
          title="Delete check-in"
          variant="text"
          onPress={() => {
            setDeleteError('');
            setDeleteTarget('checkin');
          }}
        />
      ) : null}
      <Button title="All workouts" variant="text" onPress={() => nav.popTo('History')} />
      <ConfirmDialog
        visible={deleteTarget !== null}
        eyebrow={deleteTarget === 'checkin' ? 'DELETE CHECK-IN' : 'DELETE WORKOUT'}
        title={deleteTarget === 'checkin' ? 'Delete this check-in?' : 'Delete this workout?'}
        message={
          deleteTarget === 'checkin'
            ? 'Your effort rating, body notes, and check-in photo will be removed. Your workout stays in history.'
            : 'This workout and its check-in will be permanently removed from your history.'
        }
        note={deleteError || undefined}
        cancelLabel="Keep it"
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        tone="danger"
        cancelTestID="recap-delete-cancel"
        confirmTestID="recap-delete-confirm"
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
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
  pressed: { opacity: 0.7 },
  status: { ...type.body, fontWeight: '700' },
  done: { color: colors.accent },
  pain: { color: colors.danger },
  photoWrap: { marginTop: space.lg },
  photo: { width: '100%', height: 240, borderRadius: radius.lg, backgroundColor: colors.surface },
  facebookBtn: { backgroundColor: '#1877F2', marginTop: space.md },
  shareError: { color: colors.danger, marginTop: space.xs },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  section: { marginTop: space.xl },
  exercise: { gap: space.xs, marginTop: space.md },
  month: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
  },
});
