import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import InsightsScreen from './insights';
import {
  InsightsLongMonthFixtureScreen,
  LONG_MONTH_FIXTURE,
  PAST_YEAR_FIXTURE,
} from './insights-fixture';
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
  // October 2026 (latest completed month)
  {
    id: 'hs-oct-12',
    sessionId: null,
    workoutId: 'tpl-upper',
    date: '2026-10-12',
    durationSec: 2400,
    stoppedByPain: false,
    sets: [{ exerciseId: 'bench-press', kg: 50, reps: 10 }],
  },
  {
    id: 'hs-oct-19',
    sessionId: null,
    workoutId: 'tpl-lower',
    date: '2026-10-19',
    durationSec: 2700,
    stoppedByPain: false,
    sets: [{ exerciseId: 'goblet-squat', kg: 16, reps: 12 }],
  },
  // September 2026 (completed month in archive)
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
  // July 2026 (earlier completed month; August 2026 skipped to verify absence)
  {
    id: 'hs-jul-14',
    sessionId: null,
    workoutId: 'tpl-full',
    date: '2026-07-14',
    durationSec: 2100,
    stoppedByPain: false,
    sets: [{ exerciseId: 'push-up', kg: null, reps: 15 }],
  },
];

beforeEach(async () => {
  await ReactTestRenderer.act(async () => {
    await hydrate(null);
    clearAll();
  });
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
    const featured = root.findAllByProps({ accessibilityLabel: 'October 2026 Monthly' });
    expect(featured.length).toBe(0);

    // Shows empty card description
    const textNodes = root.findAll((n) => typeof n.props.children === 'string');
    const strings = textNodes.map((n) => n.props.children);
    expect(strings).toContain('No monthly recaps yet');
  });

  test('features October as latest completed month when both October and September exist in history, and keeps months without workouts absent', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;

    // Featured card has October 2026 as the latest completed month
    const featured = root.findByProps({ accessibilityLabel: 'October 2026 Monthly' });
    expect(featured).toBeTruthy();

    // Verify month-first typography hierarchy and horizontal year in overview
    const textNodes = root.findAll((n) => typeof n.props.children === 'string');
    const strings = textNodes.map((n) => n.props.children);
    expect(strings).toContain('Monthly');
    expect(strings).toContain('October');

    // Stats row, CTA label, and chevron were removed from featured card
    const featuredStrings = featured
      .findAll((n) => typeof n.props.children === 'string')
      .map((n) => n.props.children);
    expect(featuredStrings).not.toContain('View October recap');
    expect(featuredStrings).not.toContain('2 workouts · 1 h 25 min');
    expect(featuredStrings).not.toContain('View recap');

    // Past recaps archive lists September and July
    const sepCard = root.findByProps({
      accessibilityLabel: 'September 2026 Monthly Recap, 2 workouts',
    });
    expect(sepCard).toBeTruthy();

    const julCard = root.findByProps({
      accessibilityLabel: 'July 2026 Monthly Recap, 1 workouts',
    });
    expect(julCard).toBeTruthy();

    // Verify a month without workouts (August 2026) stays strictly absent
    const augMatches = root.findAll((n) => {
      const label = n.props?.accessibilityLabel;
      const child = n.props?.children;
      return (
        (typeof label === 'string' && label.includes('August')) ||
        (typeof child === 'string' && child.includes('August'))
      );
    });
    expect(augMatches.length).toBe(0);
  });

  test('navigates to October Monthly Recap detail on card tap, renders Energy/Strength without Workout Days, and returns back', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    const featured = root.findByProps({ accessibilityLabel: 'October 2026 Monthly' });

    // Tap October card to open detail
    ReactTestRenderer.act(() => {
      featured.props.onPress();
    });

    // Verify detail screen is visible with Energy, Food Equivalent, and Strength sections
    expect(root.findByProps({ accessibilityLabel: 'Back to Insights' })).toBeTruthy();
    expect(root.findAll((n) => n.props?.children === 'ENERGY').length).toBeGreaterThan(0);
    expect(root.findAll((n) => n.props?.children === "THAT'S ABOUT").length).toBeGreaterThan(0);
    expect(root.findAll((n) => n.props?.children === 'STRENGTH').length).toBeGreaterThan(0);
    // Workout Days calendar was removed in favor of MorphingActivitiesCard
    expect(root.findAll((n) => n.props?.children === 'Workout Days').length).toBe(0);

    // Tapping Back returns to Insights overview
    const backBtn = root.findByProps({ accessibilityLabel: 'Back to Insights' });
    ReactTestRenderer.act(() => {
      backBtn.props.onPress();
    });

    // Overview is visible again with October featured
    expect(root.findByProps({ accessibilityLabel: 'October 2026 Monthly' })).toBeTruthy();
  });

  test('renders isolated long month fixture (September) with letterSpacing 0.4 without polluting normal history', () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsLongMonthFixtureScreen />);
    });

    const root = renderer!.root;
    const featured = root.findByProps({ accessibilityLabel: 'September 2026 Monthly' });
    expect(featured).toBeTruthy();

    // Find the month name text element and verify letterSpacing: 0.4
    const monthNameText = root.find(
      (n) => n.props?.children === 'September' && n.props?.style?.letterSpacing !== undefined,
    );
    expect(monthNameText).toBeTruthy();
    expect(monthNameText.props.style.letterSpacing).toBe(0.4);

    // Tapping September opens detail
    ReactTestRenderer.act(() => {
      featured.props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Back to Insights' })).toBeTruthy();
  });

  test('renders decorative two-digit solid year ("26" for 2026, "25" for 2025) while preserving complete accessible year', () => {
    // 1. October 2026
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    const featured2026 = root.findByProps({ accessibilityLabel: 'October 2026 Monthly' });
    expect(featured2026).toBeTruthy();

    // Artwork container is hidden from accessibility
    const artworkContainer = featured2026.findByProps({ importantForAccessibility: 'no' });
    expect(artworkContainer.props['aria-hidden']).toBe(true);

    // Decorative year renders final two digits "26" with solid fill #DF7328
    const text26 = artworkContainer.find(
      (n) => n.props?.children === '26' && n.props?.fill === '#DF7328',
    );
    expect(text26).toBeTruthy();

    // 2. December 2025 fixture (verifying another year)
    let renderer2025: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer2025 = ReactTestRenderer.create(
        <InsightsScreen fixtureMonth={PAST_YEAR_FIXTURE} />,
      );
    });

    const root2025 = renderer2025!.root;
    const featured2025 = root2025.findByProps({ accessibilityLabel: 'December 2025 Monthly' });
    expect(featured2025).toBeTruthy();

    const artwork2025 = featured2025.findByProps({ importantForAccessibility: 'no' });
    const text25 = artwork2025.find(
      (n) => n.props?.children === '25' && n.props?.fill === '#DF7328',
    );
    expect(text25).toBeTruthy();
  });

  test('renders MorphingActivitiesCard indicator toggle and Yearly Flipbook modal cleanly', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    const flipbookBtn = root.findByProps({ accessibilityLabel: '2026 Workout Flipbook' });
    ReactTestRenderer.act(() => {
      flipbookBtn.props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Close flipbook' })).toBeTruthy();

    ReactTestRenderer.act(() => {
      root.findByProps({ accessibilityLabel: 'Close flipbook' }).props.onPress();
    });

    // Open October detail and toggle Locket <-> Gentler indicator
    const featured = root.findByProps({ accessibilityLabel: 'October 2026 Monthly' });
    ReactTestRenderer.act(() => {
      featured.props.onPress();
    });

    const toggleBtn = root.findByProps({
      accessibilityLabel: 'Switch to activity breakdown circles',
    });
    expect(toggleBtn).toBeTruthy();
    ReactTestRenderer.act(() => {
      toggleBtn.props.onPress();
    });

    expect(
      root.findByProps({ accessibilityLabel: 'Switch to Locket photo grid' }),
    ).toBeTruthy();
  });
});
