import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { addDays, dayLabel, shortDate, toDateKey, weekStartOf, type DateKey } from '../../shared/dates';
import { averageDailySteps, getStoredSteps, type StepsByDate } from '../health/steps-history';
import type { TodaySteps } from '../health/today-steps';
import { estimatedDistanceKm, getBodyProfile } from '../profile/body-profile';
import { days, SAMPLE_STEPS_DAY } from './stepsData';

const WEEKDAY_LETTERS = 'MTWTFSS';
const MAX_WEEKS_BACK = 12;

function formatWeekRange(weekStart: DateKey): string {
  const end = addDays(weekStart, 6);
  return `${shortDate(weekStart)} – ${shortDate(end)}`;
}

/**
 * Steps detail screen.
 * When Health Connect is connected or local step history exists in `fitlens.steps`,
 * shows real daily steps for today and past days with week navigation.
 * Otherwise falls back to a clearly labelled sample preview.
 */
export function StepsScreen({
  today,
  history,
  todayDate,
  initialDate,
}: {
  today?: TodaySteps;
  history?: StepsByDate;
  todayDate?: DateKey;
  initialDate?: DateKey;
} = {}) {
  const todayKey = todayDate ?? toDateKey(new Date());
  const startDate = initialDate && initialDate <= todayKey ? initialDate : todayKey;
  const todayReal =
    today && (today.status === 'steps' || today.status === 'no-data')
      ? today.status === 'steps'
        ? today.steps
        : 0
      : null;

  const stored = history ?? getStoredSteps();
  const merged: StepsByDate = { ...stored };
  if (todayReal !== null) {
    merged[todayKey] = Math.max(merged[todayKey] ?? 0, todayReal);
  }
  const hasRealMode = todayReal !== null || Object.keys(merged).length > 0;

  const currentWeekStart = weekStartOf(todayKey);
  const earliestWeekStart = addDays(currentWeekStart, -7 * MAX_WEEKS_BACK);

  const [selectedDate, setSelectedDate] = useState<DateKey>(startDate);
  const [weekStart, setWeekStart] = useState<DateKey>(weekStartOf(startDate));
  const [sampleDay, setSampleDay] = useState<keyof typeof days>(SAMPLE_STEPS_DAY);
  const [info, setInfo] = useState(false);

  if (hasRealMode) {
    const selectedSteps = merged[selectedDate] ?? 0;
    const avg = averageDailySteps(merged);
    const diff = avg !== null ? selectedSteps - avg : null;
    const pct = avg && avg > 0 && diff !== null ? Math.round((Math.abs(diff) / avg) * 100) : null;

    const weekDates = Array.from({ length: 7 }, (_, idx) => addDays(weekStart, idx));
    const weekTotal = weekDates.reduce((sum, d) => sum + (merged[d] ?? 0), 0);
    const activeDays = weekDates.filter(d => (merged[d] ?? 0) > 0).length;
    const canGoPrev = weekStart > earliestWeekStart;
    const canGoNext = weekStart < currentWeekStart;

    const estKm = estimatedDistanceKm(selectedSteps, getBodyProfile());
    const estMin = Math.round(selectedSteps / 100);
    const estTime = estMin >= 60 ? `${Math.floor(estMin / 60)}h ${estMin % 60}m` : `${estMin}m`;

    return (
      <View style={s.root}>
        <View style={s.row}>
          <Text style={s.title}>Steps</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Explain step history"
            onPress={() => setInfo(!info)}
            style={s.infoBtn}
          >
            <Text style={s.body}>ⓘ</Text>
          </Pressable>
        </View>

        <View style={s.hero} testID="steps-real">
          <View style={s.row}>
            <Text style={s.caption}>
              {selectedDate === todayKey
                ? 'TODAY’S STEPS · HEALTH CONNECT'
                : `${dayLabel(selectedDate).toUpperCase()} · SAVED STEPS`}
            </Text>
            {pct !== null && diff !== null ? (
              <Text style={s.body}>
                {pct}% {diff < 0 ? 'below' : 'above'} avg
              </Text>
            ) : null}
          </View>
          <View style={s.sun}>
            <Text style={s.count}>{selectedSteps.toLocaleString('en')}</Text>
            <Text style={s.body}>
              {selectedDate === todayKey ? 'steps so far today' : 'steps recorded'}
            </Text>
          </View>
          {avg !== null && diff !== null ? (
            <View style={s.row}>
              <Text style={s.body}>
                Daily average{'\n'}
                {avg.toLocaleString('en')}
              </Text>
              <Text style={s.body}>
                {diff >= 0 ? '+' : '−'}
                {Math.abs(diff).toLocaleString('en')} steps
              </Text>
            </View>
          ) : (
            <Text style={s.body}>
              Your daily step totals from Health Connect are saved locally for up to 90 days so you can look back anytime.
            </Text>
          )}
        </View>

        {info ? (
          <Text style={s.body}>
            FitLens syncs daily step totals from Health Connect and stores the last 90 days on this device. Distance and walking time are estimated from step count.
          </Text>
        ) : null}

        <View style={s.row}>
          <Text style={s.heading}>
            {weekStart === currentWeekStart
              ? 'This week’s rhythm'
              : formatWeekRange(weekStart)}
          </Text>
          <View style={s.weekArrows}>
            <Pressable
              testID="steps-prev-week"
              accessibilityRole="button"
              accessibilityLabel="Previous week"
              disabled={!canGoPrev}
              onPress={() => {
                const prev = addDays(weekStart, -7);
                setWeekStart(prev);
                setSelectedDate(addDays(prev, 6));
              }}
              style={[s.arrowBtn, !canGoPrev && s.disabled]}
            >
              <Text style={s.arrowText}>‹</Text>
            </Pressable>
            <Pressable
              testID="steps-next-week"
              accessibilityRole="button"
              accessibilityLabel="Next week"
              disabled={!canGoNext}
              onPress={() => {
                const next = addDays(weekStart, 7);
                setWeekStart(next);
                setSelectedDate(next === currentWeekStart ? todayKey : addDays(next, 6));
              }}
              style={[s.arrowBtn, !canGoNext && s.disabled]}
            >
              <Text style={s.arrowText}>›</Text>
            </Pressable>
          </View>
        </View>

        <View style={s.row}>
          {weekDates.map((d, index) => {
            const isFuture = d > todayKey;
            const count = merged[d] ?? 0;
            const isSelected = d === selectedDate;
            return (
              <Pressable
                key={d}
                testID={`steps-day-${d}`}
                accessibilityRole="button"
                accessibilityLabel={`${dayLabel(d)}, ${count.toLocaleString('en')} steps`}
                accessibilityState={{ selected: isSelected, disabled: isFuture }}
                disabled={isFuture}
                onPress={() => setSelectedDate(d)}
                style={[
                  s.day,
                  isSelected && s.daySelected,
                  isFuture && s.disabled,
                ]}
              >
                <Text style={s.body}>{WEEKDAY_LETTERS[index]}</Text>
                <Text style={s.body}>{Number(d.slice(8, 10))}</Text>
                <View
                  style={[
                    s.dot,
                    (isFuture || count === 0) && s.dotEmpty,
                  ]}
                />
              </Pressable>
            );
          })}
        </View>

        <Text style={s.body}>
          {`Week total: ${weekTotal.toLocaleString('en')} steps · ${activeDays} ${activeDays === 1 ? 'active day' : 'active days'}.`}
        </Text>

        <View style={s.row}>
          <View style={s.card}>
            <Text style={s.body}>Distance</Text>
            <Text style={s.heading}>{estKm === null ? '—' : `${estKm.toFixed(2)} km`}</Text>
            <Text style={s.body}>{estKm === null ? 'Add height in Body Profile' : 'Estimated'}</Text>
          </View>
          <View style={s.card}>
            <Text style={s.body}>Walking time</Text>
            <Text style={s.heading}>{estTime}</Text>
            <Text style={s.body}>Estimated</Text>
          </View>
        </View>
      </View>
    );
  }

  // Fallback sample preview when Health Connect has not been connected yet.
  const day = days[sampleDay];
  const baseline = day.history.reduce((a, b) => a + b, 0) / 4;
  const difference = day.steps - baseline;
  return (
    <View style={s.root}>
      <View style={s.row}>
        <Text style={s.title}>Steps</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Explain baseline comparison"
          onPress={() => setInfo(!info)}
          style={s.infoBtn}
        >
          <Text style={s.body}>ⓘ</Text>
        </Pressable>
      </View>
      <View style={s.hero}>
        <Text style={s.sampleLabel}>Sample data</Text>
        <View style={s.row}>
          <Text style={s.caption}>{day.name.toUpperCase()} STEPS</Text>
          <Text style={s.body}>
            {Math.round(Math.abs(difference / baseline) * 100)}%{' '}
            {difference < 0 ? 'below' : 'above'} usual
          </Text>
        </View>
        <View style={s.sun}>
          <Text style={s.count}>{day.steps.toLocaleString()}</Text>
          <Text style={s.body}>steps by 19:00</Text>
        </View>
        <View style={s.row}>
          <Text style={s.body}>
            Usual {day.name}
            {'\n'}
            {baseline.toLocaleString()}
          </Text>
          <Text style={s.body}>
            {difference > 0 ? '+' : '−'}
            {Math.abs(difference).toLocaleString()} steps
          </Text>
        </View>
      </View>
      {info && (
        <Text style={s.body}>
          The baseline averages the step counts by 19:00 for four matching
          weekdays in the sample data.
        </Text>
      )}
      <View style={s.row}>
        <Text style={s.heading}>This week’s rhythm</Text>
        <Text style={s.body}>Oct 19–25</Text>
      </View>
      <View style={s.row}>
        {[19, 20, 21, 22, 23, 24, 25].map((date, index) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: date === sampleDay }}
            disabled={date > 23}
            onPress={() => setSampleDay(date as keyof typeof days)}
            key={date}
            style={[s.day, date === sampleDay && s.daySelected]}
          >
            <Text style={s.body}>{WEEKDAY_LETTERS[index]}</Text>
            <Text style={s.body}>{date}</Text>
            <View style={[s.dot, date > 23 && s.dotEmpty]} />
          </Pressable>
        ))}
      </View>
      <Text style={s.body}>3 of 5 days above their usual weekday level.</Text>
      <View style={s.row}>
        {[
          ['Distance', `${day.distance} km`, 'Across the day'],
          [
            'Walking time',
            `${Math.floor(day.minutes / 60)}h ${day.minutes % 60}m`,
            'Time spent walking',
          ],
        ].map(([label, value, note]) => (
          <View key={label} style={s.card}>
            <Text style={s.body}>{label}</Text>
            <Text style={s.heading}>{value}</Text>
            <Text style={s.body}>{note}</Text>
          </View>
        ))}
      </View>
      <Text style={s.heading}>Movement flow</Text>
      {day.periods.map(([time, name, steps]) => (
        <View key={time} style={s.flow}>
          <Text style={s.caption}>{time}</Text>
          <View style={s.row}>
            <Text style={s.body}>{name}</Text>
            <Text style={s.heading}>{Number(steps).toLocaleString()}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: 22 },
  infoBtn: { padding: 12 },
  title: { fontSize: 28, color: '#27362d', fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  hero: { padding: 20, borderRadius: 28, backgroundColor: '#e4ecd9', gap: 20 },
  sampleLabel: { fontSize: 13, fontWeight: '700', color: '#344d3d' },
  caption: { fontSize: 10, color: '#71806f', letterSpacing: 1 },
  body: { fontSize: 12, lineHeight: 19, color: '#68795f' },
  sun: {
    width: 210,
    height: 210,
    borderRadius: 110,
    backgroundColor: '#f4cf55',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 44, color: '#62491f', fontWeight: '800' },
  heading: { fontSize: 17, color: '#344d3d', fontWeight: '700' },
  weekArrows: { flexDirection: 'row', gap: 8 },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e4ecd9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { fontSize: 18, fontWeight: '800', color: '#27362d', lineHeight: 20 },
  disabled: { opacity: 0.4 },
  day: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
  },
  daySelected: { backgroundColor: '#dce7cf' },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#f4cf55' },
  dotEmpty: { backgroundColor: '#e0e4d9' },
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#f0f1e8',
    gap: 6,
  },
  flow: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#f0f1e8',
    gap: 4,
  },
});
