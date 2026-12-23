import React from 'react';
import { Text } from 'react-native';
import Renderer from 'react-test-renderer';
import Home from '../../screens/home';
import { clearAll, hydrate, KEYS, write } from '../../shared/storage';
import { ensureSeeded, prepareStartData } from '../../shared/seed';
import { toDateKey } from '../../shared/dates';
import { getWeekSchedule } from '../workouts/schedule';
import { weekStartOf } from '../../shared/dates';
import { saveActivity } from '../activity/activity';
import { actOnSession, startTraining } from '../training/session-model';
/** Health Connect stand-in: availability, permission and today's steps. */
const fakeHealth = ({ sdk = 'available', granted = true, steps = null }: { sdk?: 'available' | 'unavailable'; granted?: boolean; steps?: number | null }) => ({
  getSdkStatus: async () => sdk,
  checkPermission: async () => granted,
  requestPermission: async () => granted,
  getTodaySteps: async () => ({ hasData: steps !== null, steps }),
  openHealthConnectSettings: async () => true,
  openHealthConnectProvider: async () => true,
});
const mockNavigate = jest.fn();
jest.mock('../../navigation', () => ({
  useAppNavigation: () => ({ navigate: mockNavigate }),
}));
/** The pinned next-step button above the dock. */
const pinned = (tree: Renderer.ReactTestRenderer) =>
  tree.root
    .findByProps({ testID: 'home-next-step' })
    .findAll(node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function')[0];
beforeEach(async () => {
  await hydrate(null);
  ensureSeeded();
  mockNavigate.mockClear();
});
test('a fresh Home without Health Connect asks to connect instead of showing made-up steps', async () => {
  clearAll();
  prepareStartData(false);
  let tree: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<Home healthAdapter={fakeHealth({ sdk: 'unavailable' })} />);
  });
  const visibleText = () => tree!.root.findAllByType(Text).map(node => node.props.children);
  expect(visibleText()).toContain('Nothing planned today');
  expect(visibleText()).not.toContain('SAMPLE DATA');
  expect(tree!.root.findAll(n => n.props.testID === 'steps-connect').length).toBeGreaterThan(0);
  // A brand-new user is sent to the plan builder.
  expect(pinned(tree!).props.accessibilityLabel).toBe('Plan your week');
  Renderer.act(() => pinned(tree!).props.onPress());
  // ...straight into the Build my week questions.
  expect(mockNavigate).toHaveBeenCalledWith('Plan', { build: true });
  Renderer.act(() => {
    tree!.root.findAll(n => n.props.testID === 'steps-connect' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  expect(mockNavigate).toHaveBeenCalledWith('Profile');
  Renderer.act(() => tree!.unmount());
});

test('with Health Connect connected, Home shows today’s real steps', async () => {
  let tree: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<Home healthAdapter={fakeHealth({ steps: 4321 })} />);
  });
  const card = tree!.root.findAll(n => n.props.testID === 'steps-today')[0];
  expect(card.props.accessibilityLabel).toBe('Steps today, 4,321 steps. Open Steps');
  expect(JSON.stringify(tree!.toJSON())).not.toContain('SAMPLE DATA');
  // The card opens Steps, which shows today's real count and real past-day week rhythm (no sample data).
  await Renderer.act(async () => {
    tree!.root.findAll(n => n.props.testID === 'steps-today' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  expect(tree!.root.findAll(n => n.props.testID === 'steps-real').length).toBeGreaterThan(0);
  const text = JSON.stringify(tree!.toJSON());
  expect(text).toContain('4,321');
  expect(text).not.toContain('Sample data');
  expect(tree!.root.findAll(n => n.props.testID === 'steps-prev-week').length).toBeGreaterThan(0);
  Renderer.act(() => tree!.unmount());
});
test('Home renders shared planned session and opens Workout with its session id', () => {
  const day = toDateKey(new Date());
  const template = getWeekSchedule(weekStartOf(day))[0];
  write(KEYS.sessions, [
    { ...template, id: 'ss-home', date: day, status: 'planned' },
  ]);
  let tree: Renderer.ReactTestRenderer;
  Renderer.act(() => {
    tree = Renderer.create(<Home />);
  });
  // The pinned button names the workout instead of a generic "Start workout".
  expect(pinned(tree!).props.accessibilityLabel).toMatch(/^Start .+/);
  expect(pinned(tree!).props.accessibilityLabel).not.toBe('Start workout');
  Renderer.act(() => {
    pinned(tree!).props.onPress();
  });
  expect(mockNavigate).toHaveBeenCalledWith('Workout', { session: 'ss-home' });
  Renderer.act(() => tree!.unmount());
});

test.each([
  { workoutId: 'tpl-bodyweight', light: undefined, minutes: 10 },
  { workoutId: 'tpl-bodyweight', light: 1, minutes: 8 },
  { workoutId: 'tpl-bodyweight', light: 2, minutes: 7 },
  { workoutId: 'tpl-walk', light: 2, minutes: 9 },
] as const)('Home shows $minutes min for $workoutId (light=$light)', async ({ workoutId, light, minutes }) => {
  const day = toDateKey(new Date());
  write(KEYS.sessions, [{ id: 'ss-home-light', workoutId, date: day, time: null, status: 'planned', light }]);
  let tree!: Renderer.ReactTestRenderer;
  await Renderer.act(async () => {
    tree = Renderer.create(<Home healthAdapter={fakeHealth({})} />);
  });
  expect(tree.root.findAllByType(Text).map(node => node.props.children)).toContain(`${minutes} min · 3 exercises`);
  Renderer.act(() => pinned(tree).props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('Workout', { session: 'ss-home-light' });
  Renderer.act(() => tree.unmount());
});
test('Home omits Saved on this day history list and Camera practice opens supported exercises', () => {
  let tree: Renderer.ReactTestRenderer;
  Renderer.act(() => {
    tree = Renderer.create(<Home />);
  });
  Renderer.act(() => {
    saveActivity({
      id: 'ac-home',
      type: 'walk',
      name: 'Park walk',
      date: toDateKey(new Date()),
      durationSec: 900,
      distanceKm: 1,
      elevationM: null,
      note: '',
      effort: null,
      source: 'manual',
      at: new Date().toISOString(),
    });
  });
  const texts = () =>
    tree!.root.findAllByType(Text).map(node => {
      const c = node.props.children;
      return Array.isArray(c) ? c.join('') : String(c);
    });
  expect(texts().some(t => t.includes('Saved on this day'))).toBe(false);
  expect(texts().includes('Start or resume workout')).toBe(false);
  expect(texts().includes('Camera practice')).toBe(true);
  // The inline start buttons are gone: the pinned button is the only primary action.
  expect(texts().includes('Choose a workout')).toBe(false);
  expect(texts().includes('Practice with camera')).toBe(false);

  Renderer.act(() => {
    tree!.root.findByProps({ label: 'Camera practice' }).props.onPress();
  });
  expect(texts().includes('Goblet Squat')).toBe(true);
  expect(texts().includes('Chair squat')).toBe(true);

  Renderer.act(() => {
    tree!.root.findByProps({ testID: 'camera-practice-goblet-squat' }).props.onPress();
  });
  expect(mockNavigate).toHaveBeenCalledWith('Camera', { exerciseId: 'goblet-squat' });

  // Navigating to a past day hides Camera practice; the pinned button turns into Back to today.
  Renderer.act(() => {
    tree!.root.findByProps({ accessibilityLabel: 'Previous week' }).props.onPress();
  });
  expect(pinned(tree!).props.accessibilityLabel).toBe('Back to today');
  expect(texts().includes('Camera practice')).toBe(false);
  expect(texts().includes('Log activity')).toBe(true);
  expect(texts().includes('Today’s activity')).toBe(false);

  // Back to today restores today's view, and Next week hides Log activity & Activity section.
  Renderer.act(() => {
    pinned(tree!).props.onPress();
  });
  expect(texts().includes('Today’s activity')).toBe(true);
  expect(pinned(tree!).props.accessibilityLabel).not.toBe('Back to today');

  Renderer.act(() => {
    tree!.root.findByProps({ accessibilityLabel: 'Next week' }).props.onPress();
  });
  expect(pinned(tree!).props.accessibilityLabel).toBe('Back to today');
  expect(texts().includes('Camera practice')).toBe(false);
  expect(texts().includes('Log activity')).toBe(false);
  expect(texts().includes('Today’s activity')).toBe(false);

  Renderer.act(() => tree!.unmount());
});

test('an unfinished workout replaces the scheduled one on the today card and resumes it', () => {
  const day = toDateKey(new Date());
  const template = getWeekSchedule(weekStartOf(day))[0];
  write(KEYS.sessions, [{ ...template, id: 'ss-home', date: day, status: 'planned' }]);
  const now = Date.now();
  let active = startTraining(
    {
      id: 'tr-home',
      workoutId: template.workoutId,
      sessionId: null,
      title: 'Evening push',
      plan: [{ exerciseId: 'push-up', setCount: 3, restSec: 0 }],
    },
    now,
  )!;
  active = actOnSession(active, { type: 'editSet', setIndex: 0, kg: 0, reps: 10 }, now);
  active = actOnSession(active, { type: 'completeSet', setIndex: 0 }, now);
  write(KEYS.activeTraining, active);

  let tree: Renderer.ReactTestRenderer;
  Renderer.act(() => {
    tree = Renderer.create(<Home />);
  });
  const shown = (text: string) =>
    tree!.root.findAllByType(Text).some(node => {
      const c = node.props.children;
      return (Array.isArray(c) ? c.join('') : String(c)).includes(text);
    });
  expect(shown('In progress')).toBe(true);
  expect(shown('Evening push')).toBe(true);
  expect(shown('1 of 3 sets done')).toBe(true);
  expect(shown('Also scheduled today')).toBe(true);
  // Started from that scheduled session: it is the same workout, not another one.
  Renderer.act(() => { write(KEYS.activeTraining, { ...active, sessionId: 'ss-home' }); });
  expect(shown('In progress')).toBe(true);
  expect(shown('Also scheduled today')).toBe(false);
  expect(pinned(tree!).props.accessibilityLabel).toBe('Resume Evening push');
  Renderer.act(() => {
    pinned(tree!).props.onPress();
  });
  expect(mockNavigate).toHaveBeenCalledWith('Workout');
  Renderer.act(() => tree!.unmount());
});
