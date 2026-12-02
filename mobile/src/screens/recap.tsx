/** Owner: npdwuy. One workout's recap in the prototype's review style, plus its month (#43). */
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { getCheckInContext } from '../modules/checkin/checkin';
import { deleteCheckInPhoto, shareCheckInToFacebook } from '../modules/checkin/photo';
import { DEFAULT_RPE, effortLevel } from '../modules/checkin/review-model';
import { deleteReviewDurable, getHistory, type SetRecord } from '../modules/history/history';
import {
  formatDuration,
  formatKg,
  monthTotals,
  plural,
  totals,
} from '../modules/history/history-summary';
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
  if (set.kg === null) return `${set.reps} reps`;
  return `${set.kg} kg · ${set.reps} reps`;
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

export default function RecapScreen() {
  const nav = useAppNavigation();
  const historyId = useAppRoute<'Recap'>().params?.history;
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState('');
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
  const session = totals([entry]);
  const month = monthTotals(getHistory(), entry.date);
  const streak = getRhythm().streakWeeks;
  const rpe = existing?.rpe ?? DEFAULT_RPE;
  const level = effortLevel(rpe);
  const shareToFacebook = async () => {
    if (sharing) return;
    setSharing(true);
    setShareError('');
    try {
      await shareCheckInToFacebook({
        title: recap.title,
        dateLabel: shortDate(entry.date),
        durationMin: Math.max(1, Math.round(entry.durationSec / 60)),
        setCount: recap.setCount,
        exerciseCount: recap.exercises.length,
        rpe,
        effortName: level.name,
        effortColor: effortColors[rpe - 1],
        headline: entry.stoppedByPain ? 'Taking care of my body.' : 'A little stronger.',
        photoUri: existing?.photoUri ?? null,
      });
    } catch {
      setShareError('Couldn’t open Facebook share. Please try again.');
    } finally {
      setSharing(false);
    }
  };
  const removeCheckIn = async () => {
    if (removing) return;
    setRemoving(true);
    setRemoveError('');
    try {
      const removed = await deleteReviewDurable(entry.id);
      if (removed?.photoUri) {
        await deleteCheckInPhoto(removed.photoUri);
      }
      setConfirmRemoveOpen(false);
    } catch {
      setRemoveError('Couldn’t remove this check-in. Please try again.');
    } finally {
      setRemoving(false);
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
      <TopBar title="Workout recap" />
      <View style={styles.stack}>
        <Text style={type.eyebrow}>{dayLabel(entry.date)}</Text>
        <Text style={type.title} accessibilityRole="header">{recap.title}</Text>
        {entry.stoppedByPain ? (
          <Text style={[styles.status, styles.pain]}>
            Stopped for pain. Rest, and tell us where it hurt in the check-in.
          </Text>
        ) : (
          <Text style={[styles.status, styles.done]}>✓ Complete</Text>
        )}
      </View>

      {existing?.photoUri ? <RecapPhoto uri={existing.photoUri} /> : null}

      <Button
        title={sharing ? 'Preparing card…' : 'Share to Facebook'}
        trailing="↗"
        disabled={sharing}
        style={styles.facebookBtn}
        onPress={shareToFacebook}
      />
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
        <Text style={type.h2}>{plural(month.sessions, 'workout')}</Text>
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
          title="Remove check-in"
          variant="text"
          onPress={() => {
            setRemoveError('');
            setConfirmRemoveOpen(true);
          }}
        />
      ) : null}
      <Button title="All workouts" variant="text" onPress={() => nav.popTo('History')} />
      <ConfirmDialog
        visible={confirmRemoveOpen}
        eyebrow="REMOVE CHECK-IN"
        title="Remove this check-in?"
        message="Your effort rating, body notes, and check-in photo will be cleared. Your workout sets stay in history."
        note={removeError || undefined}
        cancelLabel="Keep it"
        confirmLabel={removing ? 'Removing…' : 'Remove'}
        tone="danger"
        cancelTestID="recap-remove-cancel"
        confirmTestID="recap-remove-confirm"
        onCancel={() => {
          if (!removing) setConfirmRemoveOpen(false);
        }}
        onConfirm={removeCheckIn}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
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
