import React from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { Stop } from 'react-native-svg';
import InsightsScreen from './insights';
import {
  InsightsLongMonthFixtureScreen,
  PAST_YEAR_FIXTURE,
} from './insights-fixture';
import { clearAll, hydrate, KEYS, write } from '../shared/storage';
import { buildReview } from '../modules/checkin/review-model';
import type { HistoryEntry } from '../modules/history/history-model';
import { ProportionalBalanceTrack } from '../modules/insights/ProportionalBalanceTrack';
import { YearlyRecapIntro } from '../modules/insights/YearlyRecapIntro';
import { MonthlyRecapDetail } from '../modules/insights/MonthlyRecapDetail';
import { RecapPhotoTunnel } from '../modules/insights/YearlyRecapIntroEffects';
import { SkiaPhotoPreloader } from '../modules/insights/squircle-geometry';
import { getHistory } from '../modules/history/history';
import { getActivities } from '../modules/activity/activity';
import * as gemini from '../modules/insights/insights-gemini';

// Metro supplies numeric asset IDs. Use the same shape for sample photo coverage.
jest.mock('../modules/insights/assets/moment_sunrise_run.jpg', () => 501);
jest.mock('../modules/insights/assets/moment_city_ride.jpg', () => 502);
jest.mock('../modules/insights/assets/recap-intro/photo-003.jpg', () => 503);
jest.mock('../modules/insights/assets/recap-intro/photo-061.jpg', () => 504);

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
  jest.useFakeTimers({ now: new Date(2026, 10, 30, 12) });
  await ReactTestRenderer.act(async () => {
    await hydrate(null);
    clearAll();
  });
  mockNavigate.mockClear();
  mockGoBack.mockClear();
  // The chat is hidden in the app; the chat tests below still cover the code that stays in place.
  jest.spyOn(gemini, 'askFitLensEnabled').mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('InsightsScreen', () => {
  test('hides the Ask FitLens button and question box but keeps the recap follow-ups', () => {
    jest.restoreAllMocks();
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory.map(entry => entry.date.startsWith('2026-09') ? { ...entry, durationSec: 600 } : entry));
    });
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
    const root = renderer!.root;
    expect(root.findAllByProps({ accessibilityLabel: 'Ask FitLens' })).toHaveLength(0);
    const press = (label: string) => ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: label }).props.onPress());
    press('October 2026 Monthly');
    press('What contributed to my training time?');
    expect(root.findAll(node => typeof node.props.children === 'string' && node.props.children.includes('more than in September 2026.')).length).toBeGreaterThan(0);
    expect(root.findAllByProps({ accessibilityLabel: 'Ask a follow-up' })).toHaveLength(0);
    expect(root.findAllByProps({ accessibilityLabel: 'Send question' })).toHaveLength(0);
    expect(root.findAllByProps({ accessibilityLabel: 'About the Gemini connection' })).toHaveLength(0);
  });

  test('the app never shows sample numbers: an empty year says so, and one workout counts as one', () => {
    ReactTestRenderer.act(() => { write(KEYS.history, []); });
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
    const root = renderer!.root;
    const open = () => ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Your Activity Recap 2026' }).props.onPress());
    expect(root.findAllByProps({ accessibilityLabel: 'October 2026 Monthly, sample recap' })).toHaveLength(0);
    expect(root.findByProps({ accessibilityLabel: 'November 2026 Monthly, no activity' })).toBeTruthy();
    open();
    expect(root.findAllByType(YearlyRecapIntro)).toHaveLength(0);
    expect(root.findByProps({ children: 'Your year starts with one workout' })).toBeTruthy();
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Close flipbook' }).props.onPress());

    ReactTestRenderer.act(() => { write(KEYS.history, [{ ...mockHistory[0], id: 'hs-now', date: '2026-11-30' }]); });
    open();
    const intro = root.findByType(YearlyRecapIntro);
    expect(intro.props).toMatchObject({ demo: false, sampleRecap: false, activityTotal: 1 });
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Close flipbook' }).props.onPress());
    // The current month opens right away instead of waiting for the next one.
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'November 2026 Monthly' }).props.onPress());
    expect(root.findByType(MonthlyRecapDetail).props).toMatchObject({ sampleRecap: false, recap: { monthKey: '2026-11', workoutCount: 1 } });
    ReactTestRenderer.act(() => renderer!.unmount());
  });

  test('keeps empty months muted and opens both sample recaps with empty history (design preview)', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, []);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen sampleRecaps />);
    });

    const root = renderer!.root;
    const emptyCards = root.findAllByType(View).filter((node) =>
      node.props.accessibilityLabel?.endsWith('Monthly, no activity'),
    );
    expect(emptyCards.map((card) => card.props.accessibilityLabel)).toEqual([
      'November 2026 Monthly, no activity',
      'September 2026 Monthly, no activity',
      'August 2026 Monthly, no activity',
      'July 2026 Monthly, no activity',
      'June 2026 Monthly, no activity',
      'May 2026 Monthly, no activity',
    ]);
    const mutedTints = emptyCards.map(card => {
      expect(card.findAllByProps({ fillOpacity: 0.68 })[0].props.fill).toMatch(/^url\(#recap-/);
      return card.findAllByType(Stop).map(stop => stop.props.stopColor).join(':');
    });
    expect(new Set(mutedTints).size).toBe(emptyCards.length);
    expect(emptyCards[0].props.onPress).toBeUndefined();

    const october = root.findByProps({ accessibilityLabel: 'October 2026 Monthly, sample recap' });
    ReactTestRenderer.act(() => october.props.onPress());
    const monthly = root.findByType(MonthlyRecapDetail);
    expect(monthly.props.sampleRecap).toBe(true);
    expect(monthly.props.recap).toMatchObject({
      monthKey: '2026-10',
      workoutCount: 12,
      activityCount: 14,
      activeDays: 23,
      durationSec: 1496 * 60,
    });
    expect(monthly.props.recap.distanceBreakdown?.totalKm).toBeCloseTo(213);
    expect(monthly.props.onOpenWorkoutRecap).toBeUndefined();
    expect(root.findByProps({ children: 'Sample recap' })).toBeTruthy();
    expect(monthly.findAllByType(SkiaPhotoPreloader).map(preloader => preloader.props.source)).toEqual(
      expect.arrayContaining([501, 502]),
    );
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Open photo highlights' }).props.onPress());
    expect(root.findAll(node => node.props.onPress && /^View photo from .* on October/.test(node.props.accessibilityLabel)).length).toBeGreaterThan(0);
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Close photo highlights' }).props.onPress());

    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Back to Insights' }).props.onPress());
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Your Activity Recap 2026' }).props.onPress());
    const yearly = root.findByType(YearlyRecapIntro);
    expect(yearly.props.sampleRecap).toBe(true);
    expect(yearly.props.workouts.sample.cards.length).toBeGreaterThan(0);
    expect(yearly.findByType(RecapPhotoTunnel).props.photos).toEqual(expect.arrayContaining([503, 504]));
    expect(getHistory()).toEqual([]);
    expect(getActivities()).toEqual([]);
    ReactTestRenderer.act(() => renderer!.unmount());
  });

  test('shows clickable monthly covers and keeps no-activity months in chronological order', () => {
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

    // Earlier months use the same card as the latest recap.
    const sepCard = root.findByProps({
      accessibilityLabel: 'September 2026 Monthly',
    });
    expect(sepCard).toBeTruthy();

    const julCard = root.findByProps({
      accessibilityLabel: 'July 2026 Monthly',
    });
    expect(julCard).toBeTruthy();

    expect(root.findByProps({ accessibilityLabel: 'August 2026 Monthly, no activity' })).toBeTruthy();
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
    const monthly = root.findByType(MonthlyRecapDetail);
    expect(monthly.props.sampleRecap).toBe(false);
    expect(monthly.props.recap).toMatchObject({ workoutCount: 2, activityCount: 0 });

    // Verify detail screen is visible with Energy, Food Equivalent, and Strength sections
    expect(root.findByProps({ accessibilityLabel: 'Back to Insights' })).toBeTruthy();
    expect(root.findAll((n) => n.props?.children === 'ENERGY').length).toBeGreaterThan(0);
    expect(root.findAll((n) => n.props?.children === "THAT'S ABOUT").length).toBeGreaterThan(0);
    expect(root.findAll((n) => n.props?.children === 'STRENGTH').length).toBeGreaterThan(0);
    expect(root.findAllByProps({ accessibilityLabel: 'What contributed to my training time?' })).toHaveLength(0);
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

  test('the yearly recap cover uses the profile given name, never a fixed one', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
      write(KEYS.profile, { name: 'Nguyễn Đức Huy' });
    });
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
    const root = renderer!.root;
    expect(root.findAllByProps({ accessibilityLabel: 'Huy’s Activity Recap 2026' }).length).toBeGreaterThan(0);
    expect(root.findAll(node => node.props.children === 'HUY’S').length).toBeGreaterThan(0);
    expect(JSON.stringify(renderer!.toJSON())).not.toMatch(/thong/i);
  });

  test('opens general chat, varies the Account greeting and answers a question about a specific month', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
      write(KEYS.profile, { name: 'Nguyễn Văn Thông' });
    });
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
    const root = renderer!.root;
    const press = (label: string) => ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: label }).props.onPress());
    const matchingText = (text: string) => root.findAll(node => node.props.children === text);
    press('Ask FitLens');
    expect(matchingText('Hi Thông').length).toBeGreaterThan(0);
    expect(matchingText('What’s on your mind?').length).toBeGreaterThan(0);
    press('About the Gemini connection');
    expect(matchingText('Gemini connection preview').length).toBeGreaterThan(0);
    press('Back to chat');
    expect(matchingText('Hi Thông').length).toBeGreaterThan(0);
    press('Close chat');
    press('Ask FitLens');
    expect(matchingText('What would you like to know?').length).toBeGreaterThan(0);
    const input = root.findAll(node => node.props.accessibilityLabel === 'Ask about your training' && node.props.onChangeText)[0];
    ReactTestRenderer.act(() => input.props.onChangeText('How many workouts in October?'));
    ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: 'Send question' }).props.onPress());
    expect(matchingText('You logged 2 workouts in October.').length).toBeGreaterThan(0);
    expect(matchingText('What would you like to know?')).toHaveLength(0);
  });

  test.each([
    [3, 'test gradient 3s'],
    [6, 'gradient 6s'],
    [3, 'gradient 3s vector'],
    [6, 'gradient 6s compare'],
  ] as const)('waits %i seconds for the gradient test prompt "%s"', (seconds, prompt) => {
    jest.useFakeTimers();
    let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
      const root = renderer!.root;
      const press = (label: string) => ReactTestRenderer.act(() =>
        root.findByProps({ accessibilityLabel: label }).props.onPress(),
      );
      const matchingText = (text: string) => root.findAll(node => node.props.children === text);
      const indicator = () => root.findAllByProps({ accessibilityLabel: 'Thinking…' });
      const result = `Gradient test complete. I waited ${seconds} seconds before replying.`;
      press('Ask FitLens');
      if (prompt.endsWith('compare')) {
        press(prompt);
      } else {
        const input = root.findAll(node => node.props.accessibilityLabel === 'Ask about your training' && node.props.onChangeText)[0];
        ReactTestRenderer.act(() => input.props.onChangeText(prompt));
        press('Send question');
      }
      ReactTestRenderer.act(() => jest.advanceTimersByTime(seconds * 1000 - 1));
      expect(indicator().length).toBeGreaterThan(0);
      if (prompt.endsWith('compare')) {
        expect(matchingText('Frames').length).toBeGreaterThan(0);
        expect(matchingText('Vector').length).toBeGreaterThan(0);
      }
      expect(matchingText(result)).toHaveLength(0);
      ReactTestRenderer.act(() => jest.advanceTimersByTime(1));
      expect(indicator()).toHaveLength(0);
      expect(matchingText(result).length).toBeGreaterThan(0);
    } finally {
      ReactTestRenderer.act(() => renderer?.unmount());
      jest.useRealTimers();
    }
  });

  test('asks before sending to Gemini and retries the same turn without sharing local data', async () => {
    const endpoint = 'http://127.0.0.1:8787';
    const url = jest.spyOn(gemini, 'insightsBackendUrl').mockReturnValue(endpoint);
    const mode = jest.spyOn(gemini, 'getGeminiMode').mockResolvedValue('text');
    const ask = jest.spyOn(gemini, 'askGemini')
      .mockRejectedValueOnce(new gemini.GeminiRequestError('rate_limited'))
      .mockResolvedValueOnce('Start with two short sessions each week.');
    const prompt = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
      const root = renderer!.root;
      const press = async (label: string) => ReactTestRenderer.act(async () =>
        root.findByProps({ accessibilityLabel: label }).props.onPress(),
      );
      const matchingText = (text: string) => root.findAll(node => node.props.children === text);
      const question = 'What are some ways to stay consistent with training?';
      await press('Ask FitLens');
      const input = root.findAll(node => node.props.accessibilityLabel === 'Ask about your training' && node.props.onChangeText)[0];
      ReactTestRenderer.act(() => input.props.onChangeText(question));
      await press('Send question');
      expect(ask).not.toHaveBeenCalled();
      expect(prompt.mock.calls[0][0]).toBe('Ask with Gemini?');
      await ReactTestRenderer.act(async () =>
        prompt.mock.calls[0][2]?.find(button => button.text === 'Continue with Gemini')?.onPress?.(),
      );
      expect(ask).toHaveBeenCalledWith(endpoint, question, [], undefined, expect.anything());
      expect(matchingText('Gemini has reached its request limit. Try again in a moment.').length).toBeGreaterThan(0);
      const initialQuestionCount = matchingText(question).length;
      await press('Retry');
      expect(ask).toHaveBeenCalledTimes(2);
      expect(initialQuestionCount).toBeGreaterThan(0);
      expect(matchingText(question)).toHaveLength(initialQuestionCount);
      expect(matchingText('Start with two short sessions each week.').length).toBeGreaterThan(0);
      expect(matchingText('Powered by Gemini').length).toBeGreaterThan(0);
    } finally {
      ReactTestRenderer.act(() => renderer?.unmount());
      prompt.mockRestore();
      ask.mockRestore();
      mode.mockRestore();
      url.mockRestore();
    }
  });

  test('offers a training-time follow-up only for a meaningful change', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory.map(entry => entry.date.startsWith('2026-09') ? { ...entry, durationSec: 600 } : entry));
    });
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
    const root = renderer!.root;
    const press = (label: string) => ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: label }).props.onPress());
    press('October 2026 Monthly');
    press('What contributed to my training time?');
    expect(root.findAll(node => typeof node.props.children === 'string' && node.props.children.includes('more than in September 2026.')).length).toBeGreaterThan(0);
  });

  test('opens local check-in photos inline, filters for runs and opens the source workout', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
      write(KEYS.reviews, [buildReview({
        historyId: 'hs-oct-12', rpe: 5, discomfort: [], scores: {}, note: '',
        photoUri: 'file:///checkin-photos/workout.jpg',
      }, new Date(2026, 10, 1))]);
      write(KEYS.activities, [{
        id: 'run-oct', type: 'run', name: 'Morning run', date: '2026-10-15',
        durationSec: 1800, distanceKm: 5, elevationM: null, note: '', effort: null,
        at: '2026-10-15T07:00:00Z', source: 'manual', photoUri: 'file:///checkin-photos/run.jpg',
      }]);
    });
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => { renderer = ReactTestRenderer.create(<InsightsScreen />); });
    const root = renderer!.root;
    const press = (label: string) => ReactTestRenderer.act(() => root.findByProps({ accessibilityLabel: label }).props.onPress());
    press('October 2026 Monthly');
    press('Open photo highlights');
    expect(root.findAll(node => node.props.children === 'Here are 2 check-in photos from October.').length).toBeGreaterThan(0);

    const suggestion = root.findAll(node => node.props.onPress && node.props.accessibilityLabel === 'Show only running photos')[0];
    ReactTestRenderer.act(() => suggestion.props.onPress());
    expect(root.findAll(node => node.props.children === 'Here’s 1 running photo from October.').length).toBeGreaterThan(0);

    const workoutPhoto = root.findAll(node => node.props.onPress && /^View photo from .* on October 12$/.test(node.props.accessibilityLabel))[0];
    ReactTestRenderer.act(() => workoutPhoto.props.onPress());
    press('View workout');
    expect(mockNavigate).toHaveBeenCalledWith('Recap', { history: 'hs-oct-12' });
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

    // Decorative year renders final two digits "26" using the October cover palette
    const text26 = artworkContainer.find(
      (n) => n.props?.children === '26' && n.props?.fill === '#A14739',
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
      (n) => n.props?.children === '25' && n.props?.fill === '#1B728D',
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
    const flipbookBtn = root.findByProps({ accessibilityLabel: 'Your Activity Recap 2026' });
    const carousel = root.findAllByType(ScrollView).find(scroll => scroll.props.horizontal);
    const cardLabels = carousel?.findAll(node => Boolean(node.props.accessibilityLabel))
      .map(node => node.props.accessibilityLabel);
    expect(cardLabels?.[0]).toBe('Your Activity Recap 2026');
    expect(cardLabels).toContain('October 2026 Monthly');
    expect(carousel?.props.contentContainerStyle.alignItems).toBe('flex-end');
    const monthly = root.findByProps({ accessibilityLabel: 'October 2026 Monthly' });
    const yearLayout = StyleSheet.flatten(flipbookBtn.props.style({ pressed: false }));
    const monthLayout = StyleSheet.flatten(monthly.props.style({ pressed: false }));
    expect(yearLayout.width).toBe(monthLayout.width);
    expect(yearLayout.height - monthLayout.width / monthLayout.aspectRatio).toBeCloseTo(12);
    expect(flipbookBtn.findAllByProps({ children: '26' }).length).toBeGreaterThan(0);

    ReactTestRenderer.act(() => {
      flipbookBtn.props.onPress();
    });
    expect(root.findByProps({ children: 'Activities.' })).toBeTruthy();
    const intro = root.findByType(YearlyRecapIntro);
    expect(intro.props.demo).toBe(false);
    expect(intro.props.sampleRecap).toBe(false);
    expect(intro.props.onContinue).toBeUndefined();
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

  test('selects a muscle, zooms both heatmap figures, resets the view and changes dates', () => {
    ReactTestRenderer.act(() => {
      write(KEYS.history, mockHistory);
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(<InsightsScreen />);
    });

    const root = renderer!.root;
    const focusEntry = root.findByProps({ accessibilityLabel: 'Muscle Map' });
    expect(focusEntry).toBeTruthy();

    ReactTestRenderer.act(() => {
      focusEntry.props.onPress();
    });

    // Verify period segmented control, body figures, and balance zone exist
    expect(root.findByProps({ accessibilityLabel: 'Back to Insights' })).toBeTruthy();
    expect(root.findByProps({ accessibilityLabel: 'male front muscle map' })).toBeTruthy();
    expect(root.findByProps({ accessibilityLabel: 'male back muscle map' })).toBeTruthy();

    // Tap Quads muscle group in latest active week to reveal on-demand detail sheet
    const quadsRegion = root.findByProps({
      accessibilityLabel: 'Quads, 1 main sets, 0 supporting sets',
    });
    ReactTestRenderer.act(() => {
      quadsRegion.props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Close Quads details' })).toBeTruthy();

    // Switch period to Month (October 2026) and verify Chest also appears
    const monthTab = root.findByProps({ accessibilityLabel: 'Month' });
    ReactTestRenderer.act(() => {
      monthTab.props.onPress();
    });
    const chestRegion = root.findByProps({
      accessibilityLabel: 'Chest, 1 main sets, 0 supporting sets',
    });
    ReactTestRenderer.act(() => {
      chestRegion.props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Close Chest details' })).toBeTruthy();

    // Double-tap Chest to zoom the canvas with both body views still mounted.
    ReactTestRenderer.act(() => {
      chestRegion.props.onPress();
    });
    const resetView = root.findByProps({ accessibilityLabel: 'Reset heatmap view' });
    expect(root.findByProps({ accessibilityLabel: 'male front muscle map' })).toBeTruthy();
    expect(root.findByProps({ accessibilityLabel: 'male back muscle map' })).toBeTruthy();
    ReactTestRenderer.act(() => {
      resetView.props.onPress();
    });
    expect(root.findAllByProps({ accessibilityLabel: 'Reset heatmap view' })).toHaveLength(0);

    ReactTestRenderer.act(() => {
      root.findByProps({ accessibilityLabel: 'Choose date, showing October 2026' }).props.onPress();
    });
    ReactTestRenderer.act(() => {
      root.findByProps({ accessibilityLabel: 'Previous calendar month' }).props.onPress();
    });
    ReactTestRenderer.act(() => {
      root.findByProps({ accessibilityLabel: 'Pick date 2026-09-15' }).props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Choose date, showing September 2026' })).toBeTruthy();
    expect(root.findAllByProps({ accessibilityLabel: 'Previous calendar month' })).toHaveLength(0);

    const todayButton = root.findByProps({ accessibilityLabel: 'Today' });
    expect(todayButton.props.accessibilityState.disabled).toBe(false);
    ReactTestRenderer.act(() => {
      todayButton.props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Today' }).props.accessibilityState.disabled).toBe(true);

    // Switch back to Insights Overview
    ReactTestRenderer.act(() => {
      root.findByProps({ accessibilityLabel: 'Back to Insights' }).props.onPress();
    });
    expect(root.findByProps({ accessibilityLabel: 'Muscle Map' })).toBeTruthy();
  });

  test('uses the tapped donut angle to select the visible zone and ignores the center', () => {
    const onToggleZone = jest.fn();
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ProportionalBalanceTrack
          shares={[
            { zone: 'upper', label: 'Upper', color: '#D65D55', score: 5, pct: 50 },
            { zone: 'lower', label: 'Lower', color: '#4B8259', score: 5, pct: 50 },
          ]}
          activeZone={null}
          totalSets={10}
          onToggleZone={onToggleZone}
        />,
      );
    });

    const donut = renderer!.root.findByProps({ testID: 'balance-donut' });
    ReactTestRenderer.act(() => {
      donut.props.onPress({ nativeEvent: { locationX: 76, locationY: 76 } });
      donut.props.onPress({ nativeEvent: { locationX: 132, locationY: 76 } });
      donut.props.onPress({ nativeEvent: { locationX: 20, locationY: 76 } });
    });
    expect(onToggleZone.mock.calls).toEqual([['upper'], ['lower']]);
  });
});
