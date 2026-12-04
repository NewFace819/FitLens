/**
 * Post-workout check-in (Thông's snapshots 120–126, 133–134, 259–268).
 * Route param: `history` = HistoryEntry.id (DATA_CONTRACT §12).
 * Saves only through submitCheckIn → appendReview (Đức Huy) + setMascotMood (Đỗ Huy).
 */
import { useEffect, useRef, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { deleteReviewDurable } from '../modules/history/history';
import { formatDuration } from '../modules/history/history-summary';
import { getCheckInContext, notePainStop, painRegionsForReview, submitCheckInDurable } from '../modules/checkin/checkin';
import { regionList } from '../modules/checkin/next-week';
import {
  deleteCheckInPhoto,
  pickCheckInPhoto,
  shareCheckInToFacebook,
  takeCheckInPhoto,
} from '../modules/checkin/photo';
import {
  DEFAULT_RPE, FEEDBACK_LABELS, NOTE_MAX, SENSATIONS, SENSATION_LABELS,
  effortLevel, hasPainSignal, moodAfterReview, scoreToFeedback,
  type DiscomfortDetail, type Review, type Sensation,
} from '../modules/checkin/review-model';
import { REGIONS, REGION_LABELS, type ExerciseFeedback, type Region } from '../shared/constants';
import { shortDate } from '../shared/dates';
import { PAIN_ADVICE } from '../shared/safety';
import { goBackOrHome, goHome, useAppNavigation, useAppRoute } from '../navigation';
import { Button, Chip, Divider, IconButton, Screen, Sheet } from '../ui/components';
import { ConfirmDialog } from '../ui/parts';
import { Mascot } from '../ui/Mascot';
import SafetyNotice from '../ui/safety-notice';
import { colors, effortColors, radius, space, type } from '../ui/theme';

type SheetName = null | 'help' | 'skip' | 'saved';
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const FEEDBACK_COLORS: Record<ExerciseFeedback, string> = {
  tooEasy: '#A4C9CC',
  justRight: '#B7CBAA',
  tooHard: '#E8A173',
  painful: colors.danger,
};

export default function CheckInScreen() {
  const nav = useAppNavigation();
  const { history, fromWorkout } = useAppRoute<'CheckIn'>().params ?? {};
  const ctx = history ? getCheckInContext(history) : null;

  if (!ctx) {
    return (
      <Screen>
        <Text style={[type.h2, { marginTop: 120 }]}>We couldn’t find this session.</Text>
        <Button title="Back" variant="secondary" style={{ marginTop: space.lg }} onPress={() => goBackOrHome(nav)} />
      </Screen>
    );
  }
  return <CheckInForm key={ctx.entry.id} ctx={ctx} fromWorkout={fromWorkout} />;
}

function CheckInForm({ ctx, fromWorkout }: {
  ctx: NonNullable<ReturnType<typeof getCheckInContext>>;
  fromWorkout?: boolean;
}) {
  const nav = useAppNavigation();
  const { entry, existing } = ctx;
  const stoppedByPain = entry.stoppedByPain;
  const [rpe, setRpe] = useState<number>(existing?.rpe ?? DEFAULT_RPE);
  const [discomfort, setDiscomfort] = useState<DiscomfortDetail[]>(existing?.discomfort ?? []);
  const [scores, setScores] = useState<Record<string, number>>(
    Object.fromEntries((existing?.exerciseFeedback ?? []).map((f) => [f.exerciseId, f.score])),
  );
  // After a pain stop the body question is open from the start: where it hurts matters most.
  const [showBody, setShowBody] = useState(discomfort.length > 0 || stoppedByPain);
  const [showExercises, setShowExercises] = useState(Object.keys(scores).length > 0);
  const [note, setNote] = useState(existing?.note ?? '');
  const [photoUri, setPhotoUri] = useState<string | null>(existing?.photoUri ?? null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const [sheet, setSheet] = useState<SheetName>(null);
  const [saved, setSaved] = useState<Review | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const savingRef = useRef(false);
  usePreventRemove(saving, () => setError('Please wait while your check-in is being saved.'));
  // A pain stop shows on the mascot even if this check-in is skipped.
  useEffect(() => notePainStop(entry.id), [entry.id]);

  const draft = { historyId: entry.id, rpe, discomfort, scores, note, photoUri };
  const level = effortLevel(rpe);
  const pain = hasPainSignal(draft, stoppedByPain);
  const mood = moodAfterReview(draft, stoppedByPain);

  const capturePhoto = async (source: 'camera' | 'gallery') => {
    if (photoBusy || saving) return;
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const next = source === 'camera' ? await takeCheckInPhoto() : await pickCheckInPhoto();
      if (next) {
        if (photoUri && photoUri !== existing?.photoUri) deleteCheckInPhoto(photoUri);
        setPhotoUri(next);
      }
    } catch {
      setPhotoError('Couldn’t attach that photo. Please try again.');
    } finally {
      setPhotoBusy(false);
    }
  };
  const removePhoto = () => {
    if (photoUri && photoUri !== existing?.photoUri) deleteCheckInPhoto(photoUri);
    setPhotoUri(null);
    setPhotoError('');
  };

  const shareToFacebook = async () => {
    if (sharing || saving) return;
    setSharing(true);
    setShareError('');
    try {
      await shareCheckInToFacebook({
        title: ctx.title,
        dateLabel: shortDate(entry.date),
        durationMin: Math.max(1, Math.round(entry.durationSec / 60)),
        setCount: ctx.setCount,
        exerciseCount: ctx.exercises.length,
        rpe,
        effortName: level.name,
        effortColor: effortColors[rpe - 1],
        headline: stoppedByPain ? 'Taking care of my body.' : 'A little stronger.',
        photoUri,
      });
    } catch {
      setShareError('Couldn’t open Facebook share. Please try again.');
    } finally {
      setSharing(false);
    }
  };

  const toggleRegion = (region: Region) =>
    setDiscomfort((list) =>
      list.some((d) => d.region === region) ? list.filter((d) => d.region !== region) : [...list, { region, sensations: [], exerciseId: null }],
    );
  const updateRegion = (next: DiscomfortDetail) => setDiscomfort((list) => list.map((d) => (d.region === next.region ? next : d)));

  const finish = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      setSaved(await submitCheckInDurable(draft, stoppedByPain));
      setSheet('saved');
    } catch {
      setError('Couldn’t save your check-in. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const rated = Object.keys(scores).length;
  const leaveCheckIn = () => {
    if (fromWorkout) nav.replace('Recap', { history: entry.id });
    else goHome(nav);
  };

  const confirmDeleteCheckIn = async () => {
    if (deleting || saving) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const removed = await deleteReviewDurable(entry.id);
      if (removed?.photoUri) {
        await deleteCheckInPhoto(removed.photoUri);
      }
      if (photoUri && photoUri !== removed?.photoUri) {
        await deleteCheckInPhoto(photoUri);
      }
      setConfirmDeleteOpen(false);
      goBackOrHome(nav);
    } catch {
      setDeleteError('Couldn’t delete this check-in. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const bodySection = (
    <>
      {/* Body */}
      <Text style={type.h2}>{stoppedByPain ? 'Where does it hurt?' : 'How does your body feel?'}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showBody }} onPress={() => setShowBody((v) => !v)} style={styles.bodyPrompt}>
        <Text style={styles.bandage}>🩹</Text>
        <View style={{ flex: 1 }}>
          <Text style={type.h3}>{stoppedByPain ? 'Tap the area that hurt' : 'Anything feeling uncomfortable?'}</Text>
          <Text style={styles.bodyAction}>
            {discomfort.length ? `${discomfort.length} ${discomfort.length === 1 ? 'area' : 'areas'} noted · Edit` : 'Add an area'}
          </Text>
        </View>
      </Pressable>
      {showBody ? (
        <View style={styles.wrap}>
          {REGIONS.map((r) => (
            <Chip key={r} tone="blush" label={REGION_LABELS[r]} selected={discomfort.some((d) => d.region === r)} onPress={() => toggleRegion(r)} />
          ))}
        </View>
      ) : null}
      {discomfort.map((d) => (
        <View key={d.region} style={styles.areaCard}>
          <Text style={type.h3}>{REGION_LABELS[d.region]}</Text>
          <Text style={type.caption}>Choose all that apply</Text>
          <View style={styles.wrap}>
            {SENSATIONS.map((s: Sensation) => (
              <Chip key={s} tone="blush" label={SENSATION_LABELS[s]} selected={d.sensations.includes(s)} onPress={() => updateRegion({ ...d, sensations: d.sensations.includes(s) ? d.sensations.filter((x) => x !== s) : [...d.sensations, s] })} />
            ))}
          </View>
          <Text style={[type.caption, { marginTop: space.md }]}>Related exercise · optional</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {ctx.discomfortExercises.map((e) => (
              <Chip key={e.id} tone="blush" label={e.name} selected={d.exerciseId === e.id} onPress={() => updateRegion({ ...d, exerciseId: d.exerciseId === e.id ? null : e.id })} />
            ))}
          </ScrollView>
        </View>
      ))}

      {pain || stoppedByPain ? (
        <View style={styles.safety} accessibilityLiveRegion="polite">
          <Text style={type.h3}>Listen to your body.</Text>
          <Text style={[type.caption, { color: colors.ink }]}>{PAIN_ADVICE}</Text>
          <SafetyNotice style={{ color: colors.ink }} />
        </View>
      ) : null}

    </>
  );

  return (
    <Screen
      footer={
        <>
          <Text style={[type.caption, { textAlign: 'center', marginBottom: space.sm }]}>
            {level.name} effort · {discomfort.length ? 'Body notes added' : 'Your moment to reflect'}
          </Text>
          {error ? <Text style={[type.caption, { color: colors.danger, marginBottom: space.sm }]}>{error}</Text> : null}
          <Button title={saving ? 'Saving…' : existing ? 'Update check-in' : 'Finish check-in'} disabled={saving} trailing="✓" onPress={finish} />
        </>
      }
    >
      <View pointerEvents={saving ? 'none' : 'auto'}>
      <View style={styles.nav}>
        <IconButton label="Back" onPress={() => goBackOrHome(nav)}>
          ‹
        </IconButton>
        <Pressable accessibilityRole="button" onPress={() => setSheet('skip')} hitSlop={8}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.face}>
        <Mascot mood={mood} size={160} context="check-in" />
      </View>

      <Text style={[type.title, { marginTop: space.lg }]} accessibilityRole="header">
        {stoppedByPain ? 'Let’s give your body a little care.' : 'A little stronger.'}
      </Text>
      <Text style={type.caption}>
        {stoppedByPain ? 'Stopping was the right call. A few notes help next time.' : 'Take a breath. Let’s check in.'}
      </Text>

      {stoppedByPain ? (
        <View testID="pain-first">
          {bodySection}
          <Divider />
        </View>
      ) : null}

      <View style={styles.recap}>
        <Text style={type.eyebrow}>Today’s little big things · {shortDate(entry.date)}</Text>
        <Text style={type.h2}>{ctx.title}.</Text>
        <View style={styles.stats}>
          {/* Same duration text as Recap ("5 h 01 min"), so one workout never reads two ways. */}
          <Stat value={formatDuration(entry.durationSec)} label="Time for you" />
          <Stat value={ctx.setCount} unit={ctx.setCount === 1 ? 'set' : 'sets'} label="Showing up" />
          <Stat value={ctx.exercises.length} label="Exercises" />
        </View>
      </View>

      {/* Effort (RPE 1–10, once for the whole session) */}
      <View style={styles.sectionHead}>
        <Text style={type.h2}>How did it feel?</Text>
        <IconButton label="How to rate your effort" onPress={() => setSheet('help')}>
          i
        </IconButton>
      </View>
      <Text style={type.caption}>Think about the whole session.</Text>
      <View style={styles.effortBox}>
        <View style={styles.effortHead}>
          <Text style={type.h3}>{level.name}</Text>
          <Text style={type.h2}>
            {rpe}
            <Text style={type.caption}> / 10</Text>
          </Text>
        </View>
        <Text style={[type.caption, { marginTop: space.xs }]}>{level.description}</Text>
      </View>
      <ScaleRow
        value={rpe}
        onChange={setRpe}
        colorFor={(n) => effortColors[n - 1]}
        label="Effort"
        valueText={`${rpe} out of 10, ${level.name}`}
      />
      <View style={styles.rangeLabels}>
        <Text style={type.caption}>Very light</Text>
        <Text style={type.caption}>All-out</Text>
      </View>

      <Divider />

      {stoppedByPain ? null : bodySection}

      <Divider />

      {/* Per-exercise feedback: 1 too easy · 5 just right · 10 painful */}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showExercises }} onPress={() => setShowExercises((v) => !v)} style={styles.collapse}>
        <View style={{ flex: 1 }}>
          <Text style={type.h2}>Anything you’d change?</Text>
          <Text style={type.caption}>{rated ? `${rated} ${rated === 1 ? 'exercise' : 'exercises'} rated` : 'Rate individual exercises · optional'}</Text>
        </View>
        <Text style={type.h2}>{showExercises ? '×' : '＋'}</Text>
      </Pressable>
      {showExercises ? (
        <>
          <Text style={[type.caption, { marginTop: space.sm }]}>1 = too easy · 5 = just right · 10 = painful</Text>
          {ctx.exercises.map((e) => {
            const score = scores[e.id];
            const fb = score ? scoreToFeedback(score) : null;
            return (
              <View key={e.id} style={{ marginTop: space.lg }}>
                <View style={styles.effortHead}>
                  <Text style={type.h3}>{e.name}</Text>
                  {fb ? (
                    <Pressable onPress={() => setScores(({ [e.id]: _removed, ...rest }) => rest)} accessibilityRole="button" accessibilityLabel={`Clear rating for ${e.name}`}>
                      <Text style={[type.caption, { color: FEEDBACK_COLORS[fb], fontWeight: '700' }]}>
                        {score} · {FEEDBACK_LABELS[fb]} ×
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={type.caption}>Not rated</Text>
                  )}
                </View>
                <ScaleRow
                  value={score ?? null}
                  onChange={(n) => setScores((all) => ({ ...all, [e.id]: n }))}
                  colorFor={(n) => FEEDBACK_COLORS[scoreToFeedback(n)]}
                  label={`${e.name} feedback`}
                  valueText={fb ? `${score} out of 10, ${FEEDBACK_LABELS[fb]}` : 'Not rated'}
                  compact
                />
              </View>
            );
          })}
        </>
      ) : null}

      <Divider />

      <Text style={type.h2}>Capture this moment</Text>
      <Text style={[type.caption, { marginBottom: space.sm }]}>Add a check-in photo · optional · stored on this device only</Text>
      {photoUri ? (
        <View style={styles.photoCard}>
          <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" accessibilityLabel="Check-in photo preview" />
          <View style={styles.photoActions}>
            <View style={{ flex: 1 }}>
              <Button title={photoBusy ? 'Opening…' : 'Retake'} variant="secondary" disabled={photoBusy} onPress={() => capturePhoto('camera')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Remove" variant="text" disabled={photoBusy} onPress={removePhoto} />
            </View>
          </View>
          <Button
            title={sharing ? 'Preparing card…' : 'Share to Facebook'}
            trailing="↗"
            disabled={sharing || photoBusy}
            style={styles.facebookBtn}
            onPress={shareToFacebook}
          />
          {shareError ? <Text style={[type.caption, { color: colors.danger }]}>{shareError}</Text> : null}
        </View>
      ) : (
        <View style={styles.photoActions}>
          <View style={{ flex: 1 }}>
            <Button title={photoBusy ? 'Opening…' : 'Take photo'} variant="secondary" disabled={photoBusy} onPress={() => capturePhoto('camera')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Choose photo" variant="secondary" disabled={photoBusy} onPress={() => capturePhoto('gallery')} />
          </View>
        </View>
      )}
      {photoError ? <Text style={[type.caption, { color: colors.danger, marginTop: space.sm }]}>{photoError}</Text> : null}

      <Divider />

      <Text style={type.h2}>Anything worth remembering?</Text>
      <Text style={[type.caption, { marginBottom: space.sm }]}>A thought for your next session · optional</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        multiline
        placeholder="What felt good? What would you change?"
        placeholderTextColor={colors.faint}
        style={styles.note}
        accessibilityLabel="Your session, in your words"
      />
      <Text style={[type.caption, { textAlign: 'center', marginTop: space.xl }]}>Every session tells a story. This one is yours.</Text>
      {existing ? (
        <Button
          title="Delete check-in"
          variant="danger"
          disabled={saving || deleting}
          style={styles.deleteBtn}
          onPress={() => {
            setDeleteError('');
            setConfirmDeleteOpen(true);
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDeleteOpen}
        eyebrow="DELETE CHECK-IN"
        title="Delete this check-in?"
        message="Your effort rating, body notes, and check-in photo will be removed. Your workout stays in history."
        note={deleteError || undefined}
        cancelLabel="Keep it"
        confirmLabel={deleting ? 'Deleting…' : 'Delete'}
        tone="danger"
        cancelTestID="checkin-delete-cancel"
        confirmTestID="checkin-delete-confirm"
        onCancel={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
        onConfirm={confirmDeleteCheckIn}
      />

      <Sheet visible={sheet === 'help'} onClose={() => setSheet(null)} title="Your effort, your scale.">
        <Text style={[type.body, { marginBottom: space.lg }]}>
          How demanding did the whole session feel? Think about your breathing and the effort in your muscles.
        </Text>
        <Guide range="1–3 · Light" text="Comfortable movement with plenty left." color={effortColors[1]} />
        <Guide range="4–6 · Moderate to hard" text="Noticeable effort, still feeling in control." color={effortColors[4]} />
        <Guide range="7–9 · Very hard" text="Demanding work with little left to give." color={effortColors[7]} />
        <Guide range="10 · All-out" text="Your highest effort for this session." color={effortColors[9]} />
        <Text style={[type.caption, { marginTop: space.md }]}>Pain is a separate check-in. Tell us about it under “How does your body feel?”</Text>
      </Sheet>

      <Sheet
        visible={sheet === 'skip'}
        onClose={() => setSheet(null)}
        title={stoppedByPain && discomfort.length === 0 ? 'Skip without saying where it hurt?' : 'Skip the check-in?'}>
        <Text style={[type.body, { marginBottom: space.lg }]}>
          {stoppedByPain && discomfort.length === 0
            ? 'If you tell us where it hurt, that area stays out of your next workouts until you turn it off in Profile.'
            : 'Your session is already saved. Without a check-in, next week’s plan can’t adjust to how this one felt.'}
        </Text>
        {stoppedByPain && discomfort.length === 0 ? (
          <Button
            title="Add where it hurt"
            onPress={() => {
              setSheet(null);
              setShowBody(true);
            }}
            style={{ marginBottom: space.sm }}
          />
        ) : null}
        <Button title="Skip for now" variant="secondary" onPress={leaveCheckIn} />
        <Button title="Keep checking in" variant="text" onPress={() => setSheet(null)} style={{ marginTop: space.sm }} />
      </Sheet>

      <Sheet visible={sheet === 'saved'} onClose={() => setSheet(null)} title="A moment well spent.">
        <View style={{ alignItems: 'center', marginBottom: space.lg }}>
          <Mascot mood={mood} size={120} context="check-in" />
        </View>
        <Text style={[type.body, { marginBottom: space.lg }]}>
          {ctx.title} · {level.name} effort.{' '}
          {saved?.discomfortRegions.length ? `Body notes: ${saved.discomfortRegions.map((r) => REGION_LABELS[r]).join(', ')}.` : 'No discomfort reported.'}
          {saved?.exerciseFeedback.length ? ` ${saved.exerciseFeedback.length} exercises rated.` : ''}
          {saved?.photoUri ? ' Your photo is saved on this device.' : ''}
          {saved?.note ? ' Your note is included.' : ''}
        </Text>
        {saved && painRegionsForReview(saved, stoppedByPain).length > 0 ? (
          <View style={styles.avoidNotice}>
            <Text style={[type.caption, { color: colors.ink }]}>
              {`Added ${regionList(painRegionsForReview(saved, stoppedByPain))} to your areas to avoid — you can turn this off in Profile when you feel better.`}
            </Text>
          </View>
        ) : null}
        {/* Done always leads out; after a workout the recap is an extra, not the only way on. */}
        <Button title="Done" trailing="✓" onPress={() => goHome(nav)} />
        {fromWorkout ? (
          <Button title="View recap" variant="secondary" trailing="↗" onPress={leaveCheckIn} style={{ marginTop: space.sm }} />
        ) : null}
        <Button
          title={sharing ? 'Preparing card…' : 'Share to Facebook'}
          trailing="↗"
          disabled={sharing}
          style={[styles.facebookBtn, { marginTop: space.sm }]}
          onPress={shareToFacebook}
        />
        {shareError ? <Text style={[type.caption, { color: colors.danger, marginTop: space.xs }]}>{shareError}</Text> : null}
        <Button title="Keep editing" variant="text" onPress={() => setSheet(null)} style={{ marginTop: space.sm }} />
      </Sheet>
      </View>
    </Screen>
  );
}

/** Ten tappable steps; adjustable for screen readers. */
function ScaleRow({
  value,
  onChange,
  colorFor,
  label,
  valueText,
  compact,
}: {
  value: number | null;
  onChange: (n: number) => void;
  colorFor: (n: number) => string;
  label: string;
  valueText: string;
  compact?: boolean;
}) {
  return (
    <View
      style={[styles.scale, compact && { marginTop: space.sm }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.min(10, Math.max(1, (value ?? 5) + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
    >
      {SCORES.map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          hitSlop={{ top: 10, bottom: 10 }}
          style={[styles.step, { backgroundColor: colorFor(n), height: compact ? 30 : 36 }, n === value ? styles.stepOn : value !== null && styles.stepOff]}
        >
          <Text style={[styles.stepNum, n === value && { color: colors.ink }]}>{n}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Stat({ value, unit, label }: { value: number | string; unit?: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={type.eyebrow}>{label}</Text>
      <Text style={type.h2}>
        {value}
        {unit ? <Text style={type.caption}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

function Guide({ range, text, color }: { range: string; text: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md, marginBottom: space.md }}>
      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color, marginTop: 3 }} />
      <View style={{ flex: 1 }}>
        <Text style={type.h3}>{range}</Text>
        <Text style={type.caption}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: space.md },
  skip: { fontSize: 16, fontWeight: '700', color: colors.ink, padding: space.sm },
  face: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, paddingVertical: space.xl },
  recap: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, marginVertical: space.xl },
  stats: { flexDirection: 'row', marginTop: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  effortBox: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, marginTop: space.md },
  effortHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  scale: { flexDirection: 'row', gap: 4, marginTop: space.lg },
  step: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepOn: { transform: [{ scaleY: 1.2 }], borderWidth: 2, borderColor: colors.ink },
  stepOff: { opacity: 0.45 },
  stepNum: { fontSize: 12, fontWeight: '700', color: colors.white },
  rangeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  bodyPrompt: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.md, paddingVertical: space.sm },
  bandage: { fontSize: 40, backgroundColor: colors.blushSoft, borderRadius: 32, padding: space.sm, overflow: 'hidden' },
  bodyAction: { color: colors.blush, fontWeight: '700', marginTop: space.xs },
  areaCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, marginTop: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  chipRow: { gap: space.sm, paddingTop: space.sm },
  safety: { backgroundColor: colors.blushSoft, borderRadius: radius.md, padding: space.lg, marginTop: space.lg, gap: space.xs },
  avoidNotice: { backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: space.md, marginBottom: space.lg },
  collapse: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  photoCard: { gap: space.sm },
  photoPreview: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.surface },
  photoActions: { flexDirection: 'row', gap: space.sm },
  facebookBtn: { backgroundColor: '#1877F2' },
  deleteBtn: { marginTop: space.lg },
  note: { minHeight: 110, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg, fontSize: 15, color: colors.ink, textAlignVertical: 'top' },
});
