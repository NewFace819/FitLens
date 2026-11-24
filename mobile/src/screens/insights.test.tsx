import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import InsightsScreen from './insights';
import { clearAll, hydrate, KEYS, write } from '../shared/storage';
import type { HistoryEntry } from '../modules/history/history-model';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('../navigation', () => ({
  useAppNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    canGoBack: jest.fn(() => true),
  }),
  useScopedBackHandler: jest.fn(),
  useFocusEffect: jest.fn(),
  useAppFocusEffect: jest.fn(),
}));

const mockHistory: HistoryEntry[] = [
  // September 2026 (completed month)
  {
    id: 'hs-sep-2',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-09-02',
    durationSec: 2400,
    stoppedByPain: false,
    sets: [{ exerciseId: 'bench-press', kg: 50, reps: 10 }],
  },
  {
    id: 'hs-sep-9-1',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2026-09-09',
    durationSec: 2700,
    stoppedByPain: false,
    sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 12 }],
  },
  {
    id: 'hs-sep-9-2',
    sessionId: null,
    workoutId: 'tpl-full',
    date: '2026-09-09',
    durationSec: 1200,
    stoppedByPain: false,
    sets: [{ exerciseId: 'plank', durationSec: 60 }],
  },
  // August 2026 (earlier completed month for archive)
  {
    id: 'hs-aug-1',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-08-14',
    durationSec: 2100,
    stoppedByPain: false,
    sets: [{ exerciseId: 'push-up', kg: null, reps: 15 }],
  },
];

beforeEach(async () => {
  await hydrate(null);
  clearAll();
  mockNavigate.mockClear();
  mockGoBack.mockClear();
});

describe('InsightsScreen', () => {
  test('renders empty state when no completed months have data', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, []);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    const empty = root.findAllByProps({ accessibilityLabel: 'September 2026 Monthly Recap' });
    expect(empty.length).toBe(0);

    // Shows empty card description
    const textNodes = root.findAll((n) => typeof n.props.children === 'string');
    const strings = textNodes.map((n) => n.props.children);
    expect(strings).toContain('No monthly recaps yet');
  });

  test('renders This month and featured latest completed month card', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    // Featured card has accessible label
    const featured = root.findByProps({ accessibilityLabel: 'September 2026 Monthly Recap' });
    expect(featured).toBeTruthy();

    // Past recaps archive shows August
    const augCard = root.findByProps({
      accessibilityLabel: 'August 2026 Monthly Recap, 1 workouts',
    });
    expect(augCard).toBeTruthy();
  });

  test('navigates to Monthly Recap detail on card tap, expands active day workouts, and navigates to Workout Recap', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    const featured = root.findByProps({ accessibilityLabel: 'September 2026 Monthly Recap' });

    // Tap September card to open detail
    ReactTestRenderer.act(() => {
      featured.props.onPress();
    });

    // Verify detail screen is visible
    expect(root.findByProps({ accessibilityLabel: 'Back to Insights' })).toBeTruthy();

    // Find active date day 9 button (has 2 workouts)
    const day9Btn = root.findByProps({
      accessibilityLabel: 'September 9, 2 workouts logged',
    });
    expect(day9Btn).toBeTruthy();

    // Tap active day 9 to expand its workouts
    ReactTestRenderer.act(() => {
      day9Btn.props.onPress();
    });

    // Both workouts on Day 9 are listed
    const w1 = root.findByProps({ accessibilityLabel: 'Lower Body, 45 min' });
    const w2 = root.findByProps({ accessibilityLabel: 'Full Body, 20 min' });
    expect(w1).toBeTruthy();
    expect(w2).toBeTruthy();

    // Tapping workout 1 opens Workout Recap route for hs-sep-9-1
    ReactTestRenderer.act(() => {
      w1.props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith('Recap', { history: 'hs-sep-9-1' });

    // Tapping Back returns to Insights overview
    const backBtn = root.findByProps({ accessibilityLabel: 'Back to Insights' });
    ReactTestRenderer.act(() => {
      backBtn.props.onPress();
    });

    // Overview is visible again
    expect(root.findByProps({ accessibilityLabel: 'September 2026 Monthly Recap' })).toBeTruthy();
  });
});
