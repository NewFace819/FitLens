import type { HistoryEntry } from '../history/history-model';
import {
  estimateActivityKcal,
  formatTimeTrained,
  formatWorkoutDuration,
  getCompletedMonths,
  getDaysInMonth,
  getFirstWeekdayIndex,
  getMonthlyRecap,
  getThisMonthSummary,
  layoutProgressionNodes,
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
          sets: [{ exerciseId: 'push-up', kg: null, reps: 5 }],
        },
        // Stopped before the first set: in History, but not a workout, so not counted here.
        { id: 'h-3', sessionId: null, workoutId: 'tpl-core', date: '2026-09-15', durationSec: 60, stoppedByPain: true, sets: [] },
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

    test('supports multi-source workouts and activities, dual day indicators, and distance/elevation aggregation', () => {
      const workoutEntries: HistoryEntry[] = [
        {
          id: 'w-sep-9',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-09-09',
          completedAt: '2026-09-09T08:00:00Z',
          durationSec: 2400, // 40 min
          stoppedByPain: false,
          sets: [{ exerciseId: 'bench-press', kg: 50, reps: 10 }],
        },
        {
          id: 'w-sep-15',
          sessionId: null,
          workoutId: 'tpl-lower',
          date: '2026-09-15',
          completedAt: '2026-09-15T09:00:00Z',
          durationSec: 2700, // 45 min
          stoppedByPain: false,
          sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 12 }],
        },
      ];

      const activityEntries = [
        {
          id: 'act-walk-sep-9',
          type: 'walk' as const,
          name: 'Morning Walk',
          date: '2026-09-09', // same day as w-sep-9
          durationSec: 1800, // 30 min
          distanceKm: 3.5,
          elevationM: 45,
          note: 'Sunny morning',
          effort: 'easy' as const,
          at: '2026-09-09T18:00:00Z',
          source: 'manual' as const,
        },
        {
          id: 'act-cycle-sep-20',
          type: 'cycle' as const,
          name: 'Weekend Ride',
          date: '2026-09-20',
          durationSec: 3600, // 60 min
          distanceKm: 21.0,
          elevationM: 1165,
          note: 'Hill climb',
          effort: 'hard' as const,
          at: '2026-09-20T10:00:00Z',
          source: 'manual' as const,
        },
      ];

      const recap = getMonthlyRecap('2026-09', workoutEntries, activityEntries, new Date('2026-11-24T00:00:00Z'));
      expect(recap).not.toBeNull();
      if (!recap) return;

      // Active days: Day 9 (both), Day 15 (gym), Day 20 (cycle) -> 3 active days
      expect(recap.activeDays).toBe(3);
      expect(recap.workoutCount).toBe(2);
      expect(recap.activityCount).toBe(2);
      expect(recap.totalSessions).toBe(4);

      // Duration sum: 2400 + 2700 + 1800 + 3600 = 10500 sec = 2h 55m
      expect(recap.durationSec).toBe(10500);
      expect(recap.activityMix.leadingLabel).toBe('3 active days');
      expect(recap.activityMix.subCountLabel).toBe('2 workouts · 2 activities');
      expect(recap.activityMix.dots.length).toBe(4);

      // Mixed day verification: Day 9 has both gym and walk
      const day9 = recap.calendarDays.find((d) => d.day === 9);
      expect(day9?.active).toBe(true);
      expect(day9?.hasWorkout).toBe(true);
      expect(day9?.hasActivity).toBe(true);
      expect(day9?.items.length).toBe(2);
      expect(day9?.items.some((it) => it.type === 'workout')).toBe(true);
      expect(day9?.items.some((it) => it.type === 'activity')).toBe(true);

      // Distance breakdown: 3.5 km walk + 21.0 km cycle = 24.5 km
      expect(recap.distanceBreakdown).not.toBeNull();
      expect(recap.distanceBreakdown?.totalKm).toBeCloseTo(24.5, 1);
      expect(recap.distanceBreakdown?.items.length).toBe(2);

      // Elevation breakdown: 45 m walk + 1165 m cycle = 1210 m
      expect(recap.elevationBreakdown).not.toBeNull();
      expect(recap.elevationBreakdown?.totalM).toBe(1210);
      expect(recap.elevationBreakdown?.label).toBe('1,210 m');
      expect(recap.elevationBreakdown?.items.length).toBe(2);

      // Duration breakdown sorted descending by durationSec: gym (5100s) > cycle (3600s) > walk (1800s)
      expect(recap.durationBreakdown.items.map((it) => it.kind)).toEqual(['gym', 'cycle', 'walk']);
      expect(recap.durationBreakdown.previousComparison).toBeNull();
    });

    test('computes previousComparison against same month last year when available', () => {
      const workouts: HistoryEntry[] = [
        {
          id: 'w-2026',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-09-10',
          durationSec: 3600, // 1h
          stoppedByPain: false,
          sets: [],
        },
        {
          id: 'w-2025',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2025-09-10',
          durationSec: 5400, // 1h 30m
          stoppedByPain: false,
          sets: [],
        },
      ];
      const recap = getMonthlyRecap('2026-09', workouts, [], new Date('2026-11-24T00:00:00Z'));
      expect(recap?.durationBreakdown.previousComparison).toEqual({
        label: 'September 2025: 1h 30m',
        durationSec: 5400,
        deltaSec: -1800,
        direction: 'down',
      });
    });

    test('handles activity-only months without workouts', () => {
      const activityEntries = [
        {
          id: 'act-walk-1',
          type: 'walk' as const,
          name: 'City Stroll',
          date: '2026-09-10',
          durationSec: 1200,
          distanceKm: 2.0,
          elevationM: null,
          note: '',
          effort: null,
          at: '',
          source: 'manual' as const,
        },
      ];
      const recap = getMonthlyRecap('2026-09', [], activityEntries, new Date('2026-11-24T00:00:00Z'));
      expect(recap).not.toBeNull();
      expect(recap?.workoutCount).toBe(0);
      expect(recap?.activityCount).toBe(1);
      expect(recap?.activeDays).toBe(1);
      expect(recap?.activityMix.subCountLabel).toBe('1 activity');
      expect(recap?.elevationBreakdown).toBeNull(); // missing elevation treated as absent
      expect(recap?.distanceBreakdown?.totalKm).toBe(2.0);
    });
    test('breaks equal-duration ties using alternating color contrast order (walk before run)', () => {
      const workouts: HistoryEntry[] = [
        {
          id: 'w-eq',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-09-10',
          durationSec: 5400,
          stoppedByPain: false,
          sets: [],
        },
      ];
      const activities = [
        {
          id: 'a-run',
          type: 'run' as const,
          name: 'Morning Run',
          date: '2026-09-11',
          durationSec: 1800,
          distanceKm: 4,
          elevationM: null,
          note: '',
          effort: null,
          at: '',
          source: 'manual' as const,
        },
        {
          id: 'a-walk',
          type: 'walk' as const,
          name: 'Evening Walk',
          date: '2026-09-12',
          durationSec: 1800,
          distanceKm: 2,
          elevationM: null,
          note: '',
          effort: null,
          at: '',
          source: 'manual' as const,
        },
        {
          id: 'a-cycle',
          type: 'cycle' as const,
          name: 'Ride',
          date: '2026-09-13',
          durationSec: 3600,
          distanceKm: 12,
          elevationM: null,
          note: '',
          effort: null,
          at: '',
          source: 'manual' as const,
        },
      ];
      const recap = getMonthlyRecap('2026-09', workouts, activities, new Date('2026-11-24T00:00:00Z'));
      expect(recap?.durationBreakdown.items.map((it) => it.kind)).toEqual([
        'gym',
        'cycle',
        'walk',
        'run',
      ]);
    });

    test('selects at most 1 representative photo per day even with multiple sessions and preserves 7-column week padding', () => {
      const workouts: HistoryEntry[] = [
        {
          id: 'w-multi-photo',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-10-09',
          completedAt: '2026-10-09T08:00:00Z',
          durationSec: 2400,
          stoppedByPain: false,
          sets: [],
          photoUri: 'file:///gym-morning.jpg',
        },
      ];
      const activities = [
        {
          id: 'a-multi-photo',
          type: 'run' as const,
          name: 'Evening Run',
          date: '2026-10-09',
          durationSec: 1800,
          distanceKm: 4,
          elevationM: 20,
          note: '',
          effort: null,
          at: '2026-10-09T18:30:00Z',
          source: 'manual' as const,
          photoUri: 'file:///run-evening.jpg',
        },
      ];
      const recap = getMonthlyRecap('2026-10', workouts, activities, new Date('2026-11-24T00:00:00Z'));
      expect(recap).not.toBeNull();
      const day9 = recap!.calendarDays.find((d) => d.day === 9);
      expect(day9?.primaryKind).toBe('gym');
      expect(day9?.photoUri).toBe('file:///run-evening.jpg'); // latest recorded photo picked (1 per day)
      expect(recap!.calendarWeeks[0].length).toBe(7);
      // October 2026 starts on Thursday -> 3 leading nulls, 4 active/rest days in week 1
      expect(recap!.calendarWeeks[0].filter((c) => c !== null).length).toBe(4);
    });

    test('computes strength totals, picks top progressing exercise with 3-5 bounded points, and builds monthly bars', () => {
      const workouts: HistoryEntry[] = [
        {
          id: 'sep-1',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-09-15',
          durationSec: 2400,
          stoppedByPain: false,
          sets: [{ exerciseId: 'bench-press', kg: 50, reps: 8 }],
        },
        {
          id: 'oct-1',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-10-02',
          durationSec: 2400,
          stoppedByPain: false,
          sets: [
            { exerciseId: 'bench-press', kg: 55, reps: 8 },
            { exerciseId: 'goblet-squat', kg: 20, reps: 10 },
          ],
        },
        {
          id: 'oct-2',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-10-04',
          durationSec: 2400,
          stoppedByPain: false,
          sets: [{ exerciseId: 'bench-press', kg: 57.5, reps: 8 }],
        },
        {
          id: 'oct-3',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-10-27',
          durationSec: 2400,
          stoppedByPain: false,
          sets: [{ exerciseId: 'bench-press', kg: 62.5, reps: 8 }],
        },
      ];

      const recap = getMonthlyRecap('2026-10', workouts, [], new Date('2026-11-24T00:00:00Z'));
      const strength = recap?.strengthBreakdown;
      expect(strength).toBeTruthy();
      expect(strength?.totalSets).toBe(4);
      expect(strength?.totalReps).toBe(34);
      expect(strength?.totalVolumeKg).toBe(55 * 8 + 20 * 10 + 57.5 * 8 + 62.5 * 8);
      expect(strength?.progression?.exerciseId).toBe('bench-press');
      expect(strength?.progression?.deltaLabel).toBe('+7.5 kg');
      expect(strength?.progression?.points.length).toBe(3);

      // Even though Oct 2 and Oct 4 are adjacent and Oct 27 is far away, gaps stay bounded cleanly
      const pts = strength!.progression!.points;
      const gap1 = pts[1].xRatio - pts[0].xRatio;
      const gap2 = pts[2].xRatio - pts[1].xRatio;
      expect(gap1).toBeGreaterThanOrEqual(0.25);
      expect(gap2).toBeLessThanOrEqual(0.65);
      expect(gap2).toBeGreaterThan(gap1);
      expect(pts[2].yRatio).toBeGreaterThan(pts[0].yRatio);
      expect(strength?.monthlyBars.map((b) => b.shortLabel)).toEqual(['Sep', 'Oct']);
    });

    test('layoutProgressionNodes downsamples >5 samples to 5 evenly distributed points', () => {
      const many = [1, 4, 8, 12, 16, 20, 25, 30].map((day, idx) => ({
        historyId: `h-${day}`,
        dateKey: `2026-10-${String(day).padStart(2, '0')}`,
        day,
        maxKg: 40 + idx * 2,
        reps: 10,
        setsCount: 3,
        score: 40 + idx * 2,
      }));
      const laid = layoutProgressionNodes(many, 'Oct', 31);
      expect(laid.length).toBe(5);
      expect(laid[0].day).toBe(1);
      expect(laid[4].day).toBe(30);
    });

    test('computes active energy breakdown, prior-month comparison, and 16 food equivalents', () => {
      const workouts: HistoryEntry[] = [
        {
          id: 'sep-w1',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-09-12',
          durationSec: 2700,
          stoppedByPain: false,
          sets: Array.from({ length: 12 }, () => ({ exerciseId: 'bench-press', kg: 50, reps: 10 })),
        },
        {
          id: 'oct-w1',
          sessionId: null,
          workoutId: 'tpl-upper',
          date: '2026-10-05',
          durationSec: 3600,
          stoppedByPain: false,
          sets: Array.from({ length: 16 }, () => ({ exerciseId: 'bench-press', kg: 55, reps: 10 })),
        },
      ];
      const activities = [
        {
          id: 'sep-run',
          type: 'run' as const,
          name: 'Sep Trail',
          date: '2026-09-10',
          durationSec: 1500,
          distanceKm: 5.0,
          elevationM: 100,
          note: '',
          effort: 'steady' as const,
          at: '2026-09-10T06:30:00Z',
          source: 'manual' as const,
        },
        {
          id: 'oct-run',
          type: 'run' as const,
          name: 'Morning Run',
          date: '2026-10-14',
          durationSec: 3000,
          distanceKm: 8.5,
          elevationM: 60,
          note: '',
          effort: 'hard' as const,
          at: '2026-10-14T06:30:00Z',
          source: 'manual' as const,
        },
      ];

      const recap = getMonthlyRecap('2026-10', workouts, activities, new Date('2026-11-24T00:00:00Z'));
      const energy = recap?.energyBreakdown;
      expect(energy).toBeTruthy();
      expect(energy!.totalKcal).toBeGreaterThan(900);
      expect(energy!.previousComparison?.direction).toBe('up');
      expect(energy!.previousComparison?.label).toContain('September 2026:');
      expect(energy!.items.length).toBe(2);
      expect(energy!.items[0].kcal).toBeGreaterThanOrEqual(energy!.items[1].kcal);
      expect(energy!.foodItems.length).toBeGreaterThanOrEqual(4);
      expect(energy!.foodItems.length).toBeLessThanOrEqual(36);
      expect(new Set(energy!.foodItems).size).toBeGreaterThanOrEqual(3);
      expect(energy!.foodOptions.length).toBe(16);
      expect(energy!.primaryFood.count).toBeGreaterThanOrEqual(1);

      expect(recap?.distanceBreakdown?.previousComparison?.direction).toBe('up');
      expect(recap?.distanceBreakdown?.previousComparison?.label).toContain('September 2026:');
      expect(recap?.elevationBreakdown?.previousComparison?.direction).toBe('down');
      expect(recap?.elevationBreakdown?.previousComparison?.label).toBe('September 2026: 100 m');
    });
  });
});

test('recap preserves recorded active calories including zero', () => {
  const activity = { type: 'run' as const, durationSec: 3600, effort: 'steady' as const, elevationM: 0, activeKcal: 321 };
  expect(estimateActivityKcal(activity)).toBe(321);
  const zero = { ...activity, activeKcal: 0 };
  expect(estimateActivityKcal(zero)).toBe(0);
});
