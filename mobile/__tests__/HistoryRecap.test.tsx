import React from 'react';
import Renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import HistoryScreen from '../src/screens/history';
import RecapScreen from '../src/screens/recap';
import { hydrate, type Persistence } from '../src/shared/storage';
import { appendReviewDurable, getHistory, getReview, saveHistory } from '../src/modules/history/history';
import { buildReview } from '../src/modules/checkin/review-model';
import { saveActivity } from '../src/modules/activity/activity';
import { getStore } from '../src/modules/workouts/store';

const mockNavigate = jest.fn();
const mockPopTo = jest.fn();
let mockRecapId: string | undefined;
jest.mock('../src/navigation', () => ({
  useAppNavigation: () => ({ navigate: mockNavigate, popTo: mockPopTo, replace: jest.fn() }),
  useAppRoute: () => ({ params: mockRecapId ? { history: mockRecapId } : undefined }),
  goBackOrHome: jest.fn(),
}));
jest.mock('../src/ui/components', () => {
  const { View, Text: RNText, Pressable } = require('react-native');
  return {
    Screen: ({ children, footer }: any) => (
      <View>
        {children}
        {footer}
      </View>
    ),
    TopBar: ({ title, right }: any) => (
      <View>
        <RNText>{title}</RNText>
        {right}
      </View>
    ),
    Divider: () => <View />,
    Button: ({ title, ...props }: any) => (
      <Pressable {...props}>
        <RNText>{title}</RNText>
      </Pressable>
    ),
  };
});

let app: ReactTestRenderer;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-28T03:00:00Z')); // Saturday
  mockNavigate.mockClear();
  mockPopTo.mockClear();
  mockRecapId = undefined;
  const disk = new Map<string, string>();
  const persistence: Persistence = {
    loadAll: async () => [...disk],
    save: async (k, v) => { disk.set(k, v); },
    remove: async keys => { keys.forEach(k => disk.delete(k)); },
  };
  await hydrate(persistence);
});
afterEach(async () => {
  await act(async () => app.unmount());
  jest.useRealTimers();
});

const render = async (screen: React.ReactElement) => {
  await act(async () => { app = Renderer.create(screen); });
};
/** Every string rendered inside a Text, joined per Text node. */
const texts = () =>
  app.root.findAllByType(Text).map(node => {
    const c = node.props.children;
    return Array.isArray(c) ? c.filter(x => typeof x === 'string').join('') : String(c);
  });
const shows = (text: string) => texts().some(t => t.includes(text));
const press = async (title: string) => {
  const target = app.root.findAll(n => n.props.title === title && typeof n.props.onPress === 'function')[0];
  expect(target).toBeDefined();
  await act(async () => { target.props.onPress(); });
};

const seed = async () => {
  await saveHistory({
    id: 'hs-fri', workoutId: 'tpl-lower', workoutTitle: 'Legs at home', sessionId: null,
    date: '2026-11-27', durationSec: 40 * 60, stoppedByPain: false,
    sets: [
      { exerciseId: 'goblet-squat', kg: 20, reps: 10 },
      { exerciseId: 'goblet-squat', kg: 20, reps: 10 },
    ],
    completedAt: '2026-11-27T10:00:00.000Z',
  });
  await saveHistory({
    id: 'hs-pain', workoutId: 'tpl-upper', sessionId: null,
    date: '2026-11-18', durationSec: 20 * 60, stoppedByPain: true, sets: [],
    completedAt: '2026-11-18T10:00:00.000Z',
  });
  await saveHistory({
    id: 'hs-oct', workoutId: 'tpl-full', sessionId: null,
    date: '2026-10-30', durationSec: 30 * 60, stoppedByPain: false,
    sets: [{ exerciseId: 'push-up', kg: 0, reps: 12 }],
    completedAt: '2026-10-30T10:00:00.000Z',
  });
  await appendReviewDurable(buildReview({
    historyId: 'hs-fri', rpe: 7, discomfort: [], scores: {}, note: '',
  } as any));
};

test('a new user sees a clear empty state with a way to start', async () => {
  await render(<HistoryScreen />);
  expect(shows('No workouts yet')).toBe(true);
  expect(shows('Your month in motion')).toBe(false);
  await press('Start a workout');
  // Back to an existing Workout screen rather than a second copy of it.
  expect(mockPopTo).toHaveBeenCalledWith('Workout');
});

test('history groups by week with month numbers, duration, volume, effort and pain stops', async () => {
  await seed();
  await render(<HistoryScreen />);
  expect(shows('Your month in motion · November')).toBe(true);
  // October's workout is not in this month, and one stopped before its first set is not a workout.
  expect(texts()).toContain('1 workout');
  expect(shows('1 h 00 min')).toBe(true);
  expect(shows('400 kg')).toBe(true);
  expect(shows('This week · 1 workout · 40 min')).toBe(true);
  expect(shows('Last week · 0 workouts · 20 min')).toBe(true);
  expect(shows('Oct 26 – Nov 1 · 1 workout · 30 min')).toBe(true);
  expect(shows('Legs at home')).toBe(true); // the title saved at start wins
  expect(shows('Fri, Nov 27 · 40 min · 400 kg · Effort 7/10')).toBe(true);
  expect(shows('Wed, Nov 18 · 20 min · 0 sets')).toBe(true);
  expect(shows('Stopped for pain')).toBe(true);
  expect(shows('Fri, Oct 30 · 30 min · 1 set')).toBe(true); // bodyweight shows sets, not 0 kg

  const row = app.root.findAll(n => n.props.accessibilityRole === 'button' &&
    typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Legs at home'))[0];
  await act(async () => { row.props.onPress(); });
  expect(mockNavigate).toHaveBeenCalledWith('Recap', { history: 'hs-fri' });
});

test('history also lists runs and sessions marked as done in the plan', async () => {
  const store = getStore();
  await act(async () => {
    saveActivity({
      id: 'ac-run', type: 'run', name: 'Morning run', date: '2026-11-26', durationSec: 25 * 60, distanceKm: 4.2,
      elevationM: null, note: '', effort: null, at: '2026-11-26T00:00:00.000Z', source: 'live',
    });
    const added = store.addSession({ workoutId: 'tpl-core', date: '2026-11-25' });
    if (added.ok) store.markSessionDone(added.session.id);
  });
  await render(<HistoryScreen />);
  expect(shows('No workouts yet')).toBe(false);
  expect(texts()).toContain('1 workout · 1 activity');
  expect(shows('This week · 1 workout · 1 activity · 25 min')).toBe(true);
  expect(shows('Morning run')).toBe(true);
  expect(shows('Thu, Nov 26 · 25 min · 4.2 km')).toBe(true);
  expect(shows('Wed, Nov 25 · Marked as done in your plan')).toBe(true);
});

test('recap shows the session numbers, its sets, effort and its month', async () => {
  await seed();
  mockRecapId = 'hs-fri';
  await render(<RecapScreen />);
  expect(shows('Fri, Nov 27')).toBe(true);
  expect(shows('Legs at home')).toBe(true);
  expect(shows('✓ Complete')).toBe(true);
  expect(shows('400 kg')).toBe(true);
  expect(shows('Weight × reps, added up across every set')).toBe(true);
  expect(shows('40 min')).toBe(true);
  expect(shows('2 sets')).toBe(true);
  expect(shows('1 exercise')).toBe(true);
  expect(shows('7/10')).toBe(true);
  expect(shows('Set 2 · 20 kg · 10 reps')).toBe(true);
  expect(texts()).toContain('1 workout');
  expect(shows('1 h 00 min well spent · 400 kg lifted')).toBe(true);
  await press('Edit check-in');
  expect(mockNavigate).toHaveBeenCalledWith('CheckIn', { history: 'hs-fri' });
});

test('a pain-stopped recap says so, and a missing recap offers the history list', async () => {
  await seed();
  mockRecapId = 'hs-pain';
  await render(<RecapScreen />);
  expect(shows('Stopped for pain. Rest, and tell us where it hurt in the check-in.')).toBe(true);
  expect(shows('Bodyweight and timed sets add no volume')).toBe(true);
  expect(shows('Not checked in yet')).toBe(true);
  expect(shows('✓ Complete')).toBe(false);
  await act(async () => app.unmount());

  mockRecapId = 'hs-gone';
  await render(<RecapScreen />);
  expect(shows('We couldn’t find this session.')).toBe(true);
  await press('See all workouts');
  expect(mockPopTo).toHaveBeenCalledWith('History');
});

test('recap lets the user share a past workout card to Facebook', async () => {
  const { NativeModules } = require('react-native');
  const shareMock = jest.fn(async () => 'facebook');
  NativeModules.FitLensCheckInPhoto = {
    takePhoto: jest.fn(),
    pickPhoto: jest.fn(),
    deletePhoto: jest.fn(),
    shareCheckInCard: shareMock,
  };
  try {
    await seed();
    mockRecapId = 'hs-fri';
    await render(<RecapScreen />);
    await press('Share to Facebook');
    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Legs at home',
        durationMin: 40,
        setCount: 2,
        exerciseCount: 1,
        rpe: 7,
        headline: 'A little stronger.',
        photoUri: null,
      }),
    );
  } finally {
    delete NativeModules.FitLensCheckInPhoto;
  }
});

test('history trash icon and long-press support multi-select deletion', async () => {
  await seed();
  await render(<HistoryScreen />);

  // Tap top-right trash icon -> select 2 items -> Delete (2) -> confirm
  await act(async () => {
    app.root.findByProps({ testID: 'history-trash-btn' }).props.onPress();
  });
  await act(async () => {
    app.root.findByProps({ testID: 'history-row-hs-fri' }).props.onPress();
    app.root.findByProps({ testID: 'history-row-hs-pain' }).props.onPress();
  });
  await press('Delete (2)');
  await act(async () => {
    await app.root.findByProps({ testID: 'history-delete-confirm' }).props.onPress();
  });
  expect(getHistory().map(h => h.id)).toEqual(['hs-oct']);
  expect(getReview('hs-fri')).toBeNull();

  // Long-press enters select mode with that item pre-selected
  await act(async () => {
    app.root.findByProps({ testID: 'history-row-hs-oct' }).props.onLongPress();
  });
  await press('Delete (1)');
  await act(async () => {
    await app.root.findByProps({ testID: 'history-delete-confirm' }).props.onPress();
  });
  expect(getHistory()).toHaveLength(0);
  expect(shows('No workouts yet')).toBe(true);
});

test('recap lets the user delete a check-in while keeping the workout', async () => {
  await seed();
  mockRecapId = 'hs-fri';
  await render(<RecapScreen />);
  expect(getReview('hs-fri')).not.toBeNull();
  await press('Delete check-in');
  await act(async () => {
    await app.root.findByProps({ testID: 'recap-delete-confirm' }).props.onPress();
  });
  expect(getReview('hs-fri')).toBeNull();
  expect(getHistory().some(h => h.id === 'hs-fri')).toBe(true);
});

// QA 2026-12-15: bodyweight sets read "0 kg · 12 reps" here but "Body weight × 12" in the workout.
test('a recap calls a set without weight "Body weight", not 0 kg', async () => {
  await seed();
  mockRecapId = 'hs-oct';
  await render(<RecapScreen />);
  expect(shows('Set 1 · Body weight · 12 reps')).toBe(true);
  expect(shows('0 kg · 12 reps')).toBe(false);
});

// QA 2026-12-15: Recap kept asking where it hurt after the check-in had already answered.
test('a pain-stopped recap names the area once the check-in has it', async () => {
  const ASK = 'tell us where it hurt in the check-in';
  await seed();
  mockRecapId = 'hs-pain';
  // Checked in, but no area picked: the question still stands.
  await appendReviewDurable(buildReview({
    historyId: 'hs-pain', rpe: 5, discomfort: [], scores: {}, note: '',
  } as any));
  await render(<RecapScreen />);
  expect(shows(ASK)).toBe(true);
  await act(async () => app.unmount());

  await appendReviewDurable(buildReview({
    historyId: 'hs-pain', rpe: 5, discomfort: [{ region: 'knees', severity: 'mild' }], scores: {}, note: '',
  } as any));
  await render(<RecapScreen />);
  expect(shows('Stopped for pain: knees.')).toBe(true);
  expect(shows(ASK)).toBe(false);
});

// QA 2026-12-15: with the check-in skipped, the shared card still said "Check-in complete" and "Moderate · 5/10".
test('a recap without a check-in does not offer the check-in card', async () => {
  await seed();
  mockRecapId = 'hs-oct';
  await render(<RecapScreen />);
  expect(shows('Not checked in yet')).toBe(true);
  expect(shows('Share to Facebook')).toBe(false);
  expect(shows('Add check-in')).toBe(true);
});

// QA 2026-12-15: 3 min 40 s read "3 min" in Recap and "4 min" on the card.
test('the shared card shows the same minutes as the recap', async () => {
  const { NativeModules } = require('react-native');
  const shareMock = jest.fn(async () => 'facebook');
  NativeModules.FitLensCheckInPhoto = { shareCheckInCard: shareMock };
  try {
    await saveHistory({
      id: 'hs-220s', workoutId: 'tpl-full', sessionId: null,
      date: '2026-11-27', durationSec: 220, stoppedByPain: false,
      sets: [{ exerciseId: 'push-up', kg: 0, reps: 12 }],
      completedAt: '2026-11-27T10:00:00.000Z',
    });
    await appendReviewDurable(buildReview({
      historyId: 'hs-220s', rpe: 6, discomfort: [], scores: {}, note: '',
    } as any));
    mockRecapId = 'hs-220s';
    await render(<RecapScreen />);
    expect(shows('3 min')).toBe(true);
    await press('Share to Facebook');
    expect(shareMock).toHaveBeenCalledWith(expect.objectContaining({ durationMin: 3, rpe: 6 }));
  } finally {
    delete NativeModules.FitLensCheckInPhoto;
  }
});

test('History and Recap show the same month: marked-done sessions and activities count in both', async () => {
  await seed();
  const store = getStore();
  await act(async () => {
    saveActivity({
      id: 'ac-run', type: 'run', name: 'Morning run', date: '2026-11-26', durationSec: 25 * 60, distanceKm: 4.2,
      elevationM: null, note: '', effort: null, at: '2026-11-26T00:00:00.000Z', source: 'live',
    });
    const added = store.addSession({ workoutId: 'tpl-core', date: '2026-11-25' });
    if (added.ok) store.markSessionDone(added.session.id);
  });
  await render(<HistoryScreen />);
  expect(texts()).toContain('2 workouts · 1 activity');
  expect(shows('1 h 25 min')).toBe(true);
  await act(async () => app.unmount());
  mockRecapId = 'hs-fri';
  await render(<RecapScreen />);
  expect(texts()).toContain('2 workouts · 1 activity');
  expect(shows('1 h 25 min well spent')).toBe(true);
});

test('with only activities there is nothing to select, so History has no delete button', async () => {
  await act(async () => {
    saveActivity({
      id: 'ac-run', type: 'run', name: 'Morning run', date: '2026-11-26', durationSec: 25 * 60, distanceKm: 4.2,
      elevationM: null, note: '', effort: null, at: '2026-11-26T00:00:00.000Z', source: 'live',
    });
  });
  await render(<HistoryScreen />);
  expect(app.root.findAll(n => n.props.testID === 'history-trash-btn')).toHaveLength(0);
});
