import type { HistoryEntry } from '../history/history-model';
import {
  formatTimeTrained,
  formatWorkoutDuration,
  getCompletedMonths,
  getDaysInMonth,
  getFirstWeekdayIndex,
  getMonthlyRecap,
  getThisMonthSummary,
  resolveMostLoggedExercises,
} from './monthly-recap-model';

describe('monthly-recap-model', () => {
  describe('date calculations', () => {
    test('handles leap February and standard months', () => {
      expect(getDaysInMonth(2024, 2)).toBe(29); // 2024 leap year
      expect(getDaysInMonth(2026, 2)).toBe(28); // 2026 non-leap
      expect(getDaysInMonth(2026, 9)).toBe(30); // September 30 days
      expect(getDaysInMonth(2026, 10)).toBe(31); // October 31 days
    });

    test('calculates first weekday index according to Monday=0 standard', () => {
      // 2026-09-01 was a Tuesday -> index 1
      expect(getFirstWeekdayIndex(2026, 9)).toBe(1);
      // 2026-02-01 was a Sunday -> index 6
      expect(getFirstWeekdayIndex(2026, 2)).toBe(6);
      // 2026-06-01 is a Monday -> index 0
      expect(getFirstWeekdayIndex(2026, 6)).toBe(0);
    });

    test('formats training time and workout duration safely', () => {
      expect(formatTimeTrained(0).label).toBe('0 min');
      expect(formatTimeTrained(45 * 60).label).toBe('45 min');
      expect(formatTimeTrained(8 * 3600 + 24 * 60).label).toBe('8 h 24 min');
      expect(formatTimeTrained(2 * 3600).label).toBe('2 h');

      expect(formatWorkoutDuration(0)).toBe('0 min');
      expect(formatWorkoutDuration(30)).toBe('< 1 min');
      expect(formatWorkoutDuration(42 * 60)).toBe('42 min');
      expect(formatWorkoutDuration(75 * 60)).toBe('1 h 15 min');
    });
  });

  describe('This month & completed months summaries', () => {
    const fixedNow = new Date('2026-11-24T12:00:00Z');

    const sampleEntries: HistoryEntry[] = [
      // September 2026: 3 workouts on 2 distinct days
      {
        id: 'hs-sep-1',
        sessionId: null,
        workoutId: 'tpl-upper',
        date: '2026-09-02',
        durationSec: 2400,
        stoppedByPain: false,
        sets: [{ exerciseId: 'bench-press', kg: 50, reps: 10 }],
      },
      {
        id: 'hs-sep-2a',
        sessionId: null,
        workoutId: 'tpl-lower',
        date: '2026-09-09',
        durationSec: 1800,
        stoppedByPain: false,
        sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 12 }],
      },
      {
        id: 'hs-sep-2b',
        sessionId: null,
        workoutId: 'tpl-full',
        date: '2026-09-09', // same day as 2a
        durationSec: 1200,
        stoppedByPain: false,
        sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 10 }],
      },
      // October 2026: 1 workout
      {
        id: 'hs-oct-1',
        sessionId: null,
        workoutId: 'tpl-upper',
        date: '2026-10-15',
        durationSec: 2700,
        stoppedByPain: false,
        sets: [{ exerciseId: 'push-up', kg: null, reps: 15 }],
      },
      // November 2026 (current month-to-date)
      {
        id: 'hs-nov-1',
        sessionId: null,
        workoutId: 'tpl-full',
        date: '2026-11-10',
        durationSec: 3000,
        stoppedByPain: false,
        sets: [{ exerciseId: 'plank', durationSec: 60 }],
      },
      // Future record in current month (should be excluded)
      {
        id: 'hs-nov-future',
        sessionId: null,
        workoutId: 'tpl-full',
        date: '2026-11-28',
        durationSec: 3600,
        stoppedByPain: false,
        sets: [],
      },
    ];

    test('getThisMonthSummary excludes future records and calculates totals', () => {
      const summary = getThisMonthSummary(sampleEntries, fixedNow);
      expect(summary.monthKey).toBe('2026-11');
      expect(summary.monthName).toBe('November');
      expect(summary.year).toBe(2026);
      expect(summary.workoutCount).toBe(1); // hs-nov-1 only; hs-nov-future excluded
      expect(summary.durationSec).toBe(3000);
      expect(summary.durationLabel).toBe('50 min');
    });

    test('getCompletedMonths groups and orders completed months newest-first', () => {
      const completed = getCompletedMonths(sampleEntries, fixedNow);
      expect(completed.length).toBe(2);
      expect(completed[0].monthKey).toBe('2026-10');
      expect(completed[0].workoutCount).toBe(1);
      expect(completed[0].activeDays).toBe(1);

      expect(completed[1].monthKey).toBe('2026-09');
      expect(completed[1].workoutCount).toBe(3);
      expect(completed[1].activeDays).toBe(2); // 2 distinct dates (09-02 and 09-09)
      expect(completed[1].durationSec).toBe(5400); // 2400 + 1800 + 1200
    });

    test('handles empty history cleanly', () => {
      const thisMonth = getThisMonthSummary([], fixedNow);
      expect(thisMonth.workoutCount).toBe(0);
      expect(thisMonth.durationSec).toBe(0);

      const completed = getCompletedMonths([], fixedNow);
      expect(completed).toEqual([]);
    });
  });

  describe('resolveMostLoggedExercises', () => {
    test('counts an exercise once per workout even if multiple sets are logged', () => {
      const entries: HistoryEntry[] = [
        {
          id: 'w1',
          sessionId: null,
          workoutId: 'tpl-lower',
          date: '2026-09-01',
          durationSec: 1800,
          stoppedByPain: false,
          sets: [
            { exerciseId: 'goblet-squat', kg: 16, reps: 10 },
            { exerciseId: 'goblet-squat', kg: 16, reps: 10 },
            { exerciseId: 'goblet-squat', kg: 16, reps: 8 },
          ],
        },
      ];
      const highlights = resolveMostLoggedExercises(entries);
      expect(highlights.mode).toBe('single');
      if (highlights.mode === 'single') {
        expect(highlights.item.id).toBe('goblet-squat');
        expect(highlights.item.count).toBe(1);
      }
    });

    test('presents bars when at least 3 exercises appeared in multiple workouts', () => {
      const entries: HistoryEntry[] = [
        {
          id: 'w1',
          sessionId: null,
          workoutId: 'tpl-1',
          date: '2026-09-01',
          durationSec: 1800,
          stoppedByPain: false,
          sets: [
            { exerciseId: 'goblet-squat', kg: 16, reps: 10 },
            { exerciseId: 'bench-press', kg: 50, reps: 10 },
            { exerciseId: 'push-up', kg: null, reps: 15 },
          ],
        },
        {
          id: 'w2',
          sessionId: null,
          workoutId: 'tpl-2',
          date: '2026-09-03',
          durationSec: 1800,
          stoppedByPain: false,
          sets: [
            { exerciseId: 'goblet-squat', kg: 16, reps: 10 },
            { exerciseId: 'bench-press', kg: 50, reps: 10 },
            { exerciseId: 'push-up', kg: null, reps: 15 },
          ],
        },
        {
          id: 'w3',
          sessionId: null,
          workoutId: 'tpl-3',
          date: '2026-09-05',
          durationSec: 1800,
          stoppedByPain: false,
          sets: [
            { exerciseId: 'goblet-squat', kg: 16, reps: 10 },
          ],
        },
      ];

      const highlights = resolveMostLoggedExercises(entries);
      expect(highlights.mode).toBe('bars');
      if (highlights.mode === 'bars') {
        expect(highlights.items.length).toBe(3);
        expect(highlights.items[0].id).toBe('goblet-squat');
        expect(highlights.items[0].count).toBe(3);
        expect(highlights.items[1].count).toBe(2);
        expect(highlights.items[2].count).toBe(2);
      }
    });

    test('returns none if no exercises logged', () => {
      const entries: HistoryEntry[] = [
        {
          id: 'w-empty',
          sessionId: null,
          workoutId: 'tpl-empty',
          date: '2026-09-01',
          durationSec: 600,
          stoppedByPain: false,
          sets: [],
        },
      ];
      expect(resolveMostLoggedExercises(entries).mode).toBe('none');
    });
  });

  describe('getMonthlyRecap detail assembly', () => {
    test('builds full calendar grid and groups same-day workouts', () => {
      const entries: HistoryEntry[] = [
        {
          id: 'h-1',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-09-02',
          durationSec: 1800,
          stoppedByPain: false,
          sets: [{ exerciseId: 'bench-press', kg: 40, reps: 10 }],
        },
        {
          id: 'h-2a',
          sessionId: null,
          workoutId: 'tpl-lower',
          date: '2026-09-09',
          durationSec: 2100,
          stoppedByPain: false,
          sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 10 }],
        },
        {
          id: 'h-2b',
          sessionId: null,
          workoutId: 'nonexistent-id', // missing workout ID fallback
          date: '2026-09-09',
          durationSec: 900,
          stoppedByPain: true,
          sets: [],
        },
      ];

      const recap = getMonthlyRecap('2026-09', entries, new Date('2026-11-24T00:00:00Z'));
      expect(recap).not.toBeNull();
      if (!recap) return;

      expect(recap.monthName).toBe('September');
      expect(recap.year).toBe(2026);
      expect(recap.workoutCount).toBe(3);
      expect(recap.activeDays).toBe(2);
      expect(recap.daysInMonth).toBe(30);

      // Day 9 has 2 workouts
      const day9 = recap.calendarDays.find((d) => d.day === 9);
      expect(day9?.active).toBe(true);
      expect(day9?.workouts.length).toBe(2);
      // Fallback title for nonexistent ID
      expect(day9?.workouts[1].title).toBe('Workout');
      expect(day9?.workouts[1].stoppedByPain).toBe(true);

      // Inactive day
      const day1 = recap.calendarDays.find((d) => d.day === 1);
      expect(day1?.active).toBe(false);
      expect(day1?.workouts.length).toBe(0);

      // Calendar weeks row structure
      expect(recap.calendarWeeks.length).toBeGreaterThanOrEqual(4);
      // Tuesday start -> first item of week 0 is null (Monday)
      expect(recap.calendarWeeks[0][0]).toBeNull();
      expect(recap.calendarWeeks[0][1]?.day).toBe(1);
    });
  });
});
