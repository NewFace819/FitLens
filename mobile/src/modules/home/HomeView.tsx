import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { timeIcon } from './prototypeAssets';
import { styles as s, colors, Button } from './primitives';
import { StepSun } from './StepSun';
import { days, SAMPLE_STEPS_DAY } from './stepsData';
import { Icon } from './Icon';
import type { TodaySteps } from '../health/today-steps';
import type { StepsByDate } from '../health/steps-history';
import { shortDate } from '../../shared/dates';
import { Mascot } from '../mascot/MascotView';
import { Activity as Entry } from '../activity/activity';
import { addDays, weekStartOf, toDateKey } from '../../shared/dates';
import { formatDuration } from '../history/history-summary';
import { quietDayLine } from './next-step';
const today = () => toDateKey(new Date());
export type HomeDestination = 'workouts' | 'plan' | 'steps';
export type HomePlan = {
  id: string;
  date: string;
  name: string;
  minutes?: number;
  exercises?: number;
  time?: string | null;
};
/** A workout or an activity; an activity (run, walk…) has no sets. */
export type WorkoutMetric = { date: string; durationSec: number; sets: number; kind?: 'activity' };
/** A workout that was started and not finished yet (shown on today's card before any schedule). */
export type HomeInProgress = {
  title: string;
  detail: string;
  /** The planned session it was started from, so the card does not list it a second time. */
  sessionId?: string | null;
};
const stepsCard = {
  flex: 1,
  backgroundColor: '#e4ecd9',
  borderRadius: 22,
  padding: 16,
  gap: 12,
} as const;
const stepsNote = { color: colors.ink, fontSize: 14, lineHeight: 20 } as const;
const stepsLink = { color: colors.primary, fontSize: 14, fontWeight: '700' } as const;
export function ActivitySection({
  onSteps,
  workouts = [],
  date = today(),
  steps,
  stepsHistory,
  onConnectSteps,
}: {
  onSteps?: () => void;
  workouts?: WorkoutMetric[];
  date?: string;
  /** Today's real steps from Health Connect. Absent = the old labelled sample (previews, tests). */
  steps?: TodaySteps;
  /** Locally persisted daily step counts keyed by YYYY-MM-DD. */
  stepsHistory?: StepsByDate;
  /** Opens where Health Connect can be connected (Profile). */
  onConnectSteps?: () => void;
}) {
  const recorded = workouts.filter(w => w.date === date);
  const sampleSteps = days[SAMPLE_STEPS_DAY].steps;
  const isToday = date === today();
  const metricCards = [
    [
      'Workout Time',
      // Rounded down, as in History, so the two never disagree.
      Math.floor(recorded.reduce((n, w) => n + w.durationSec, 0) / 60),
      'min',
    ],
    ['Sets completed', recorded.reduce((n, w) => n + w.sets, 0), 'sets'],
  ] as const;
  return (
    <View style={{ flexDirection: 'row', gap: 12, height: 188 }}>
      {steps === undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Steps, sample data, ${sampleSteps.toLocaleString('en')} steps`}
          onPress={onSteps}
          style={stepsCard}
        >
          <Text style={s.body}>
            Steps ›
          </Text>
          <StepSun size={126} steps={sampleSteps} caption="SAMPLE DATA" />
        </Pressable>
      ) : !isToday && (steps.status === 'steps' || steps.status === 'no-data' || stepsHistory?.[date] !== undefined) ? (
        <Pressable
          testID="steps-past"
          accessibilityRole="button"
          accessibilityLabel={`Steps on ${shortDate(date)}, ${(stepsHistory?.[date] ?? 0).toLocaleString('en')} steps. Open Steps`}
          onPress={onSteps}
          style={stepsCard}
        >
          <Text style={s.body}>Steps ›</Text>
          <StepSun
            size={126}
            steps={stepsHistory?.[date] ?? 0}
            caption={shortDate(date).toUpperCase()}
          />
        </Pressable>
      ) : !isToday ? (
        <Pressable
          testID="steps-connect"
          accessibilityRole="button"
          accessibilityLabel="Steps. Connect Health Connect to see your steps"
          onPress={onConnectSteps}
          style={stepsCard}
        >
          <Text style={s.body}>Steps</Text>
          <Text style={stepsNote}>Connect Health Connect to see your steps here.</Text>
          {onConnectSteps ? <Text style={stepsLink}>Set up ›</Text> : null}
        </Pressable>
      ) : steps.status === 'steps' || steps.status === 'no-data' ? (
        <Pressable
          testID="steps-today"
          accessibilityRole="button"
          accessibilityLabel={`Steps today, ${(steps.status === 'steps' ? steps.steps : 0).toLocaleString('en')} steps. Open Steps`}
          onPress={onSteps}
          style={stepsCard}
        >
          <Text style={s.body}>Steps ›</Text>
          <StepSun size={126} steps={steps.status === 'steps' ? steps.steps : 0} caption="TODAY" />
        </Pressable>
      ) : steps.status === 'loading' ? (
        <View testID="steps-loading" style={stepsCard}>
          <Text style={s.body}>Steps</Text>
          <Text style={stepsNote}>Reading today’s steps…</Text>
        </View>
      ) : (
        <Pressable
          testID="steps-connect"
          accessibilityRole="button"
          accessibilityLabel={
            steps.status === 'not-connected'
              ? 'Steps. Connect Health Connect to see your steps'
              : 'Steps. Health Connect is needed to see your steps'
          }
          onPress={onConnectSteps}
          style={stepsCard}
        >
          <Text style={s.body}>Steps</Text>
          <Text style={stepsNote}>
            {steps.status === 'not-connected'
              ? 'Connect Health Connect to see your steps here.'
              : 'Your steps show here when Health Connect is set up on this phone.'}
          </Text>
          {onConnectSteps ? <Text style={stepsLink}>Set up ›</Text> : null}
        </Pressable>
      )}
      <View style={{ flex: 1, gap: 12 }}>
        {metricCards.map(([label, value, unit], i) => (
          <View
            key={label}
            style={{
              flex: 1,
              borderRadius: 22,
              backgroundColor: i ? '#eee5d7' : '#e1e9ee',
              padding: 14,
              gap: 6,
            }}
          >
            <Text style={s.body}>{label}</Text>
            <View style={s.row}>
              <Text style={{ fontSize: 26, color: colors.ink }}>
                {value} <Text style={{ fontSize: 12 }}>{unit}</Text>
              </Text>
              {i ? (
                <Icon name="check" size={30} />
              ) : (
                <SvgXml xml={timeIcon} width={26} height={26} />
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
export type HomeStrength = { level: number; name: string; hint: string; progress: number };
export type HomeWeek = { done: number; goal: number; paused?: boolean };
export function HomeScreen({
  entries,
  plans = [],
  workouts = [],
  go,
  onLog,
  error,
  retry,
  date: controlledDate,
  onDateChange,
  onAccount,
  inProgress,
  onPracticeCamera,
  strength,
  week,
  onRhythm,
  next,
  doneToday,
  steps,
  stepsHistory,
  onConnectSteps,
}: {
  entries: Entry[];
  plans?: HomePlan[];
  workouts?: WorkoutMetric[];
  go: (route: HomeDestination) => void;
  onLog: (date: string) => void;
  error: boolean;
  retry: () => void;
  /** Selected day; when given, the screen owns it (so the pinned button can jump back to today). */
  date?: string;
  onDateChange?: (date: string) => void;
  onAccount?: () => void;
  inProgress?: HomeInProgress | null;
  onPracticeCamera?: () => void;
  strength?: HomeStrength;
  week?: HomeWeek;
  onRhythm?: () => void;
  next?: { name: string; date: string } | null;
  doneToday?: { historyId: string | null; stoppedForPain?: boolean } | null;
  /** Today's real steps from Health Connect (absent in previews: the labelled sample shows). */
  steps?: TodaySteps;
  stepsHistory?: StepsByDate;
  onConnectSteps?: () => void;
}) {
  const [ownDate, setOwnDate] = useState(today());
  const date = controlledDate ?? ownDate;
  const setDate = (d: string) => {
    setOwnDate(d);
    onDateChange?.(d);
  };
  const shift = addDays;
  const first = weekStartOf(date);
  const todayKey = today();
  const thisWeek = first === weekStartOf(todayKey);
  const isToday = date === todayKey;
  const isPast = date < todayKey;
  const isFuture = date > todayKey;
  const records = entries.filter(e => e.date === date);
  const planned = isPast ? undefined : plans.find(p => p.date === date);
  // An unfinished workout wins over today's schedule, so Home never invites a second start.
  const live = isToday && inProgress ? inProgress : null;
  const alsoPlanned = live ? plans.find(p => p.date === date && p.id !== live.sessionId) : undefined;
  const dateLabel = new Date(date + 'T12:00:00').toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
  });
  const quiet = quietDayLine({
    date,
    today: todayKey,
    doneToday,
    next,
    activitiesToday: workouts.filter(w => w.date === todayKey && w.kind === 'activity').length,
  });
  const eyebrow = live
    ? 'In progress'
    : planned
      ? `Scheduled${planned.time ? ` · ${planned.time}` : ''}`
      : isPast && records.length > 0
        ? `Completed on ${dateLabel}`
        : null;
  const title = error
    ? 'Activity couldn’t be loaded.'
    : live
      ? live.title
      : planned
        ? planned.name
        : isPast
          ? records.length > 0
            ? `${records.length} ${records.length === 1 ? 'session' : 'sessions'} recorded`
            : 'No recorded activity.'
          : quiet.title;
  const detail = error
    ? null
    : live
      ? live.detail
      : planned
        ? [
            planned.minutes ? planned.minutes + ' min' : null,
            planned.exercises ? planned.exercises + ' exercises' : null,
          ]
            .filter(Boolean)
            .join(' · ')
        : isPast
          ? null
          : quiet.detail;
  return (
    <View style={{ gap: 14 }}>
      <View>
        <Text
          style={{
            position: 'absolute',
            zIndex: 1,
            top: 6,
            color: colors.ink,
            fontWeight: '600',
            fontSize: 15,
          }}
        >
          FitLens
        </Text>
        <Mascot />
        {onAccount && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Profile and Settings"
            onPress={onAccount}
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: '#e6c9b7',
                backgroundColor: '#f5e4d7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="profile" size={20} color="#a65536" />
            </View>
          </Pressable>
        )}
      </View>
      {strength && (
        <View testID="home-strength" style={{ gap: 6 }}>
          <View style={s.row}>
            <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '600' }}>
              Strength · Level {strength.level} {strength.name}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{strength.hint}</Text>
          </View>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Progress to the next strength level"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(strength.progress * 100) }}
            style={{ height: 6, borderRadius: 3, backgroundColor: '#dce2d4' }}
          >
            <View
              style={{
                height: 6,
                borderRadius: 3,
                width: `${Math.round(strength.progress * 100)}%`,
                backgroundColor: '#c9822f',
              }}
            />
          </View>
        </View>
      )}
      <View style={s.row}>
        <Pressable
          accessibilityRole={onRhythm ? 'button' : undefined}
          accessibilityLabel={onRhythm ? 'View rhythm' : undefined}
          disabled={!onRhythm}
          onPress={onRhythm}
          style={{ flexShrink: 1, gap: 2 }}
        >
          <Text style={s.heading}>
            {thisWeek
              ? 'This week'
              : new Date(first + 'T12:00:00').toLocaleDateString('en', {
                  month: 'short',
                  day: 'numeric',
                })}
            {onRhythm ? ' ›' : ''}
          </Text>
          {week && thisWeek && (
            <Text testID="home-week-goal" style={{ color: colors.muted, fontSize: 12 }}>
              {week.done} of {week.goal} sessions{week.paused ? ' · Paused' : ''}
            </Text>
          )}
        </Pressable>
        <View style={{ flexDirection: 'row' }}>
          {[-7, 7].map(delta => (
            <Pressable
              key={delta}
              accessibilityRole="button"
              accessibilityLabel={delta < 0 ? 'Previous week' : 'Next week'}
              onPress={() => setDate(shift(date, delta))}
              style={{
                width: 44,
                height: 36,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name={delta < 0 ? 'left' : 'right'} size={16} />
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: 7 }, (_, i) => {
          const d = shift(first, i);
          const selected = d === date;
          const currentDay = d === todayKey;
          const marked = entries.some(e => e.date === d) || plans.some(p => p.date === d);
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`${d}${currentDay ? ', today' : ''}${marked ? ', has activity' : ''}`}
              accessibilityState={{ selected }}
              onPress={() => setDate(d)}
              style={{
                flex: 1,
                paddingVertical: 10,
                alignItems: 'center',
                borderRadius: 18,
                backgroundColor: selected ? colors.selection : 'transparent',
                gap: 4,
                borderWidth: 1,
                borderColor: selected ? '#738466' : 'transparent',
              }}
            >
              <Text
                style={{
                  color: currentDay ? colors.ink : colors.muted,
                  fontSize: 12,
                  fontWeight: currentDay ? '700' : '400',
                }}
              >
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}
              </Text>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: currentDay ? colors.primary : 'transparent',
                }}
              >
                <Text
                  style={{
                    color: currentDay ? '#fffef9' : colors.ink,
                    fontSize: 17,
                    fontWeight: currentDay ? '700' : '400',
                  }}
                >
                  {Number(d.slice(-2))}
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 10 }}>{marked ? '●' : ' '}</Text>
            </Pressable>
          );
        })}
      </View>
      <View
        testID="home-day-card"
        style={{
          gap: 4,
          padding: 16,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: '#dce3d4',
          backgroundColor: '#fbfaf5',
        }}
      >
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {(isToday ? 'Today, ' : '') + dateLabel + (eyebrow ? ` · ${eyebrow}` : '')}
        </Text>
        <Text style={s.heading}>{title}</Text>
        {error ? (
          <Button label="Try again" onPress={retry} />
        ) : (
          <>
            {detail ? <Text style={s.body}>{detail}</Text> : null}
            {alsoPlanned && (
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                Also scheduled today: {alsoPlanned.name}
              </Text>
            )}
            {/* Today too: a run saved a minute ago has to show up somewhere. */}
            {!isFuture &&
              records.map(e => (
                <View
                  key={e.id}
                  style={{
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.rule,
                  }}
                >
                  <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '600' }}>{e.name}</Text>
                  <Text style={s.body}>{formatDuration(e.durationSec)}</Text>
                </View>
              ))}
          </>
        )}
      </View>
      {!isFuture && (
        <>
          <Text style={s.heading}>
            {isToday ? 'Today’s activity' : `${dateLabel} activity`}
          </Text>
          <ActivitySection
            date={date}
            workouts={workouts}
            onSteps={() => go('steps')}
            steps={steps}
            stepsHistory={stepsHistory}
            onConnectSteps={onConnectSteps}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -18 }}>
            <Button quiet label="Log activity" onPress={() => onLog(date)} />
            {isToday && onPracticeCamera && (
              <Button quiet label="Camera practice" onPress={onPracticeCamera} />
            )}
          </View>
        </>
      )}
    </View>
  );
}

/** The single primary action, pinned just above the dock (rendered outside the scroll view). */
export function NextStepBar({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  return (
    <View
      testID="home-next-step"
      style={{
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 6,
        gap: 4,
        borderTopWidth: 1,
        borderTopColor: '#e6e8de',
        backgroundColor: colors.paper,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint || undefined}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 52,
          borderRadius: 26,
          paddingHorizontal: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primary,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text numberOfLines={1} style={{ color: '#fffef9', fontSize: 16, fontWeight: '700' }}>
          {label}
        </Text>
      </Pressable>
      {hint ? (
        <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
