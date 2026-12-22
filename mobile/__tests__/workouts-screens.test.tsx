/**
 * UI tests for Hải's Workouts and Plan screens, on the app's shared storage (no device storage).
 * A tiny two-tab harness stands in for navigation so a test can move between the screens.
 * @format
 */

import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import ReactTestRenderer, { ReactTestInstance } from 'react-test-renderer';
import { getStore } from '../src/modules/workouts/store';
import { getProfile, saveProfilePreferences } from '../src/modules/profile/profile';
import { submitCheckIn } from '../src/modules/checkin/checkin';
import { getNextWeekAdjustment } from '../src/modules/checkin/next-week';
import PlanScreen, { adjustEffect, adjustNote, overlappingSessions, type WeekAdjustment } from '../src/screens/PlanScreen';
import WorkoutsScreen from '../src/screens/WorkoutsScreen';
import { hydrate, KEYS, localStorageView, write } from '../src/shared/storage';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { notificationPlan } from '../src/modules/reminders/reminder-model';
import { enableDefaultReminderIfUnset, getReminder, setReminder } from '../src/modules/reminders/reminders';

const clock = DateTimePickerAndroid as unknown as { nextTime: string | null; open: jest.Mock };

const TODAY = '2026-11-12'; // a Thursday in the week of 2026-11-09

// Unmount every screen a test created. Plan's status message hides itself after 4 s; a screen left
// mounted would fire that timer while later test files run, and Jest fails the run with
// "Cannot log after tests are done".
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
const originalCreate = ReactTestRenderer.create;
(ReactTestRenderer as { create: typeof originalCreate }).create = ((...args: Parameters<typeof originalCreate>) => {
  const tree = originalCreate(...args);
  mounted.push(tree);
  return tree;
}) as typeof originalCreate;
afterEach(async () => {
  const trees = mounted.splice(0);
  await ReactTestRenderer.act(async () => {
    trees.forEach(tree => {
      try {
        tree.unmount();
      } catch {
        // already unmounted by the test
      }
    });
  });
});

const tick = () => new Promise<void>(r => setTimeout(() => r(), 5));

const onStart = jest.fn();
const onStartSession = jest.fn();
let profile: Record<string, unknown> | undefined;
let getAdjustment: (weekStart: string) => WeekAdjustment = () => ({ loadAdjust: 0 });

function Harness({ today }: { today: string }) {
  const [tab, setTab] = useState<'workouts' | 'plan'>('workouts');
  return (
    <View>
      {tab === 'workouts' ? (
        <WorkoutsScreen store={getStore()} onStart={onStart} />
      ) : (
        <PlanScreen
          store={getStore()}
          today={today}
          onStart={onStartSession}
          getProfile={() => profile ?? getProfile()}
          savePreferences={saveProfilePreferences}
          getAdjustment={week => getAdjustment(week)}
        />
      )}
      {(['workouts', 'plan'] as const).map(t => (
        <Pressable key={t} testID={`tab-${t}`} onPress={() => setTab(t)}>
          <Text>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** What is saved under a key (the raw `{v, data}` JSON), as the device would get it. */
const saved = { get: (key: string) => localStorageView.getItem(key) ?? undefined };

async function render() {
  onStart.mockClear();
  profile = undefined;
  getAdjustment = () => ({ loadAdjust: 0 });
  onStartSession.mockClear();
  await hydrate(null); // empty storage for every test
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<Harness today={TODAY} />);
  });
  return { tree, backend: { data: saved } };
}
const byId = (tree: ReactTestRenderer.ReactTestRenderer, id: string): ReactTestInstance =>
  tree.root.findByProps({ testID: id });
const has = (tree: ReactTestRenderer.ReactTestRenderer, id: string) => tree.root.findAllByProps({ testID: id }).length > 0;
// "Build my week" and "Copy to next week" live in the week menu (•••) once a week has sessions;
// an empty week shows "Build my week" on its own card. Tests keep using the old ids.
const MENU_ITEMS: Record<string, string> = { 'build-week': 'menu-build-week', 'copy-week': 'menu-copy-week' };
const press = async (tree: ReactTestRenderer.ReactTestRenderer, id: string) => {
  if (MENU_ITEMS[id] && !tree.root.findAllByProps({ testID: id }).length && tree.root.findAllByProps({ testID: 'week-menu' }).length) {
    await ReactTestRenderer.act(async () => {
      await byId(tree, 'week-menu').props.onPress();
    });
    id = MENU_ITEMS[id];
  }
  await ReactTestRenderer.act(async () => {
    await byId(tree, id).props.onPress();
  });
};
const text = (tree: ReactTestRenderer.ReactTestRenderer) =>
  JSON.stringify(tree.toJSON());

test('renders the Workouts tab with the routines', async () => {
  const { tree } = await render();
  expect(has(tree, 'tab-workouts')).toBe(true);
  expect(text(tree)).toContain('Upper Body');
  expect(text(tree)).toContain('Routines');
});

test('creating a workout opens it, lists it under "Your workouts" and saves it to the device', async () => {
  const { tree, backend } = await render();
  await ReactTestRenderer.act(async () => {
    byId(tree, 'workout-name').props.onChangeText('My Sunday session');
  });
  await press(tree, 'create-workout');
  expect(has(tree, 'add-exercise')).toBe(true); // now on the detail screen, ready to add exercises
  expect(text(tree)).toContain('My Sunday session');
  await press(tree, 'back');
  expect(text(tree)).toContain('Your workouts');
  await ReactTestRenderer.act(tick);
  expect(backend.data.get('fitlens.workouts')).toContain('My Sunday session');
});

test('an empty name is refused with a message', async () => {
  const { tree } = await render();
  await press(tree, 'create-workout');
  expect(byId(tree, 'workouts-status').props.children).toContain('name');
});

test('Plan tab: build a week, apply it, then mark one done and remove one', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  expect(byId(tree, 'week-label').props.children).toBe('This week');

  await press(tree, 'build-week');
  await press(tree, 'preview-draft');
  // findAll sees both the component and the native element it renders; count native elements only
  expect(tree.root.findAll(n => n.props.testID === 'draft-row' && typeof n.type === 'string')).toHaveLength(3);
  await press(tree, 'apply-draft');
  expect(byId(tree, 'plan-status').props.children).toContain('Added 3 sessions');

  const sessionIds = tree.root
    .findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('session-') && typeof n.props.onPress === 'function')
    .map(n => n.props.testID as string);
  const unique = [...new Set(sessionIds)];
  expect(unique).toHaveLength(3);

  await press(tree, unique[0]);
  await press(tree, 'mark-done');
  expect(byId(tree, 'plan-status').props.children).toBe('Marked as done. It counts for your weekly goal; start a workout to record sets and time.');

  await press(tree, unique[1]);
  await press(tree, 'remove-session');
  await press(tree, 'remove-confirm');
  expect([...new Set(tree.root.findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('session-') && typeof n.props.onPress === 'function').map(n => n.props.testID))]).toHaveLength(2);
});

test('Plan tab: avoiding every area gives a clear message and applies nothing', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  for (const r of ['knees', 'back', 'wrists', 'shoulders', 'ankles', 'hips']) {
    await press(tree, `avoid-${r}`);
  }
  await press(tree, 'preview-draft');
  expect(has(tree, 'draft-empty')).toBe(true);
  expect(has(tree, 'apply-draft')).toBe(false);
});

test('Plan tab: week navigation and copying a week', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'add-2026-11-13');
  await press(tree, 'pick-tpl-core');
  expect(byId(tree, 'plan-status').props.children).toContain('Added');
  await press(tree, 'copy-week');
  expect(byId(tree, 'plan-status').props.children).toContain('Copied 1 session');
  await press(tree, 'next-week');
  expect(byId(tree, 'week-label').props.children).toBe('Next week');
  expect(has(tree, 'day-2026-11-17')).toBe(true);
  await press(tree, 'prev-week');
  expect(byId(tree, 'week-label').props.children).toBe('This week');
});

test('copying onto a week that already has a plan asks first, then replaces instead of piling up', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'add-2026-11-13');
  await press(tree, 'pick-tpl-core');
  await press(tree, 'copy-week'); // next week was empty: copies straight away
  expect(byId(tree, 'plan-status').props.children).toContain('Copied 1 session');
  const planned = () => getStore().getWeekSchedule('2026-11-16').filter(s => s.status === 'planned');
  expect(planned()).toHaveLength(1);

  await press(tree, 'copy-week'); // next week has 1 planned now: ask first
  expect(byId(tree, 'copy-replace-confirm')).toBeTruthy();
  await press(tree, 'copy-replace-cancel');
  expect(planned()).toHaveLength(1);

  await press(tree, 'copy-week');
  await press(tree, 'copy-replace-confirm');
  expect(planned()).toHaveLength(1); // replaced, not 2
  expect(byId(tree, 'plan-status').props.children).toContain('replacing 1 planned');
});

const end = async (tree: ReactTestRenderer.ReactTestRenderer, id: string, value: string) => {
  await ReactTestRenderer.act(async () => {
    byId(tree, id).props.onEndEditing({ nativeEvent: { text: value } });
  });
};
const status = (tree: ReactTestRenderer.ReactTestRenderer) => byId(tree, 'detail-status').props.children;

test('editing a routine makes your own copy and leaves the routine untouched', async () => {
  const { tree, backend } = await render();
  await press(tree, 'workout-tpl-upper');
  expect(text(tree)).toContain('Changing a routine makes your own copy');
  await press(tree, 'sets-plus-0');
  expect(status(tree)).toContain('own copy');
  expect(byId(tree, 'sets-0').props.children).toBe(4); // bench press default is 3 sets
  await press(tree, 'back');
  const json = text(tree);
  expect(json).toContain('Your workouts');
  await ReactTestRenderer.act(tick);
  expect(backend.data.get('fitlens.workouts')).toContain('tpl-upper'); // basedOn
  // the routine itself still has 3 sets
  await press(tree, 'workout-tpl-upper');
  expect(byId(tree, 'sets-0').props.children).toBe(3);
});

test('detail: reps, order, add and remove exercises, rename', async () => {
  const { tree } = await render();
  await ReactTestRenderer.act(async () => {
    byId(tree, 'workout-name').props.onChangeText('Mine');
  });
  await press(tree, 'create-workout');
  await press(tree, 'add-exercise');
  // the picker offers How to beside exercises that have a guide, and only those
  const shown = (id: string) => tree.root.findAll(n => typeof n.type === 'string' && n.props.testID === id).length > 0;
  expect(shown('pick-guide-goblet-squat')).toBe(true);
  expect(shown('pick-guide-heel-slide')).toBe(false);
  await press(tree, 'exercise-goblet-squat');
  await press(tree, 'add-exercise');
  await press(tree, 'exercise-biceps-curl');
  expect(text(tree)).toContain('Goblet Squat');
  expect(text(tree)).toContain('Biceps Curl');

  await end(tree, 'reps-0', '15');
  expect(byId(tree, 'reps-0').props.defaultValue).toBe('15');

  await press(tree, 'down-0'); // squat moves below curl
  const order = (t: ReactTestRenderer.ReactTestRenderer) =>
    [text(t).indexOf('Goblet Squat'), text(t).indexOf('Biceps Curl')];
  expect(order(tree)[1]).toBeLessThan(order(tree)[0]);

  await press(tree, 'remove-0'); // removes the curl (now first)
  expect(text(tree)).not.toContain('Biceps Curl');
  expect(text(tree)).toContain('Goblet Squat');

  await end(tree, 'title-input', 'Mine renamed');
  expect(status(tree)).toBe('Renamed.');
});

test('detail: a workout on the plan cannot be deleted; after removing it from the plan it can', async () => {
  const { tree } = await render();
  await ReactTestRenderer.act(async () => {
    byId(tree, 'workout-name').props.onChangeText('Planned one');
  });
  await press(tree, 'create-workout');
  await press(tree, 'back');
  await press(tree, 'tab-plan');
  await press(tree, 'add-2026-11-13');
  const pickId = tree.root
    .findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('pick-wk-') && typeof n.type === 'string')
    .map(n => n.props.testID as string)[0];
  await press(tree, pickId);
  const sessionId = tree.root
    .findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('session-') && typeof n.type === 'string')
    .map(n => n.props.testID as string)[0];

  await press(tree, 'tab-workouts');
  await press(tree, pickId.replace('pick-', 'workout-'));
  await press(tree, 'delete-workout');
  expect(status(tree)).toContain('on your plan');

  await press(tree, 'back');
  await press(tree, 'tab-plan');
  await press(tree, sessionId);
  await press(tree, 'remove-session');
  await press(tree, 'remove-confirm');
  await press(tree, 'tab-workouts');
  await press(tree, pickId.replace('pick-', 'workout-'));
  await press(tree, 'delete-workout');
  expect(byId(tree, 'workouts-status').props.children).toBe('Workout deleted.');
  expect(text(tree)).not.toContain('Planned one');
});

test('Plan: set a time and move a session to another day; a clash is refused', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  const addOn = async (date: string) => {
    await press(tree, `add-${date}`);
    await press(tree, 'pick-tpl-core');
  };
  await addOn('2026-11-13');
  await addOn('2026-11-14');
  const ids = [...new Set(tree.root
    .findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('session-') && typeof n.type === 'string')
    .map(n => n.props.testID as string))];
  expect(ids).toHaveLength(2);

  await press(tree, ids[0]);
  clock.nextTime = '18:30';
  await press(tree, 'time-other'); // Android clock dialog
  expect(clock.open).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'time', is24Hour: true }));
  await press(tree, 'save-session');
  expect(text(tree)).toContain('· 18:30');

  await press(tree, ids[1]);
  await press(tree, 'day-chip-2026-11-13'); // same day as the first one
  await press(tree, 'time-other');
  await press(tree, 'save-session');
  expect(byId(tree, 'edit-error').props.children).toContain('already have a workout');

  await press(tree, 'time-19:00'); // a quick pick: a different time on that day is fine
  await press(tree, 'save-session');
  expect(text(tree)).toContain('· 19:00');
  expect(byId(tree, 'plan-status').props.children).toBe('Saved.');

  // Cancelling the clock keeps the time that was there.
  await press(tree, ids[1]);
  clock.nextTime = 'dismiss';
  await press(tree, 'time-other');
  await press(tree, 'save-session');
  expect(text(tree)).toContain('· 19:00');
});

test('Start: a workout opens the workout screen with its id; an empty workout cannot start', async () => {
  const { tree } = await render();
  await press(tree, 'workout-tpl-upper');
  await press(tree, 'start-workout');
  expect(onStart).toHaveBeenCalledWith('tpl-upper');

  await press(tree, 'back');
  await ReactTestRenderer.act(async () => {
    byId(tree, 'workout-name').props.onChangeText('Empty one');
  });
  await press(tree, 'create-workout');
  expect(has(tree, 'start-workout')).toBe(false);
});

test('Start: a planned session opens the workout screen with the session id; a done one does not', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, `add-${TODAY}`);
  await press(tree, 'pick-tpl-core');
  const id = [...new Set(tree.root
    .findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('session-') && typeof n.type === 'string')
    .map(n => n.props.testID as string))][0];
  await press(tree, id);
  await press(tree, 'start-session');
  expect(onStartSession).toHaveBeenCalledWith(id.replace('session-', ''));

  await press(tree, id);
  await press(tree, 'mark-done');
  await press(tree, id);
  expect(has(tree, 'start-session')).toBe(false);
});

test('Start: a planned session on another day cannot be started, like its day card', async () => {
  const { tree } = await render();
  const past = getStore().addSession({ workoutId: 'tpl-core', date: '2026-11-10' });
  const future = getStore().addSession({ workoutId: 'tpl-core', date: '2026-11-13' });
  if (!past.ok || !future.ok) throw new Error('setup');
  await press(tree, 'tab-plan');
  for (const s of [past.session, future.session]) {
    expect(has(tree, `start-${s.id}`)).toBe(false);
    await press(tree, `session-${s.id}`);
    expect(has(tree, 'start-session')).toBe(false);
  }
  expect(onStartSession).not.toHaveBeenCalled();
});

const nativeRows = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
const checked = (tree: ReactTestRenderer.ReactTestRenderer, id: string) => byId(tree, id).props.selected;

test('confirming a suggested week saves preferences and later suggestions use the latest settings', async () => {
  const { tree } = await render();
  getAdjustment = () => ({ loadAdjust: 0, avoidRegions: ['ankles'] });
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  await press(tree, 'experience-picker');
  await press(tree, 'experience-intermediate');
  await press(tree, 'duration-45');
  await press(tree, 'equip-mat');
  await press(tree, 'preview-draft');
  expect(getProfile()).toMatchObject({ experience: 'beginner', minutes: 30, equipment: [] });

  await press(tree, 'apply-draft');
  expect(getProfile()).toMatchObject({
    experience: 'intermediate',
    minutes: 45,
    equipment: ['mat'],
    avoidRegions: [],
    trainingPlanConfigured: true,
  });

  await saveProfilePreferences({ experience: 'advanced', minutes: 25 });
  await press(tree, 'build-week');
  expect(has(tree, 'draft-row')).toBe(true);
  await press(tree, 'change-draft-answers');
  expect(checked(tree, 'duration-25')).toBe(true);
  await press(tree, 'experience-picker');
  expect(checked(tree, 'experience-advanced')).toBe(true);
});

test('Build my week starts from the saved profile; profile areas to avoid cannot be unticked', async () => {
  const { tree } = await render();
  profile = { goal: 'strength', daysPerWeek: 4, minutes: 30, equipment: ['dumbbells', 'bands'], avoidRegions: ['knees'] };
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  expect(checked(tree, 'goal-strength')).toBe(true);
  expect(checked(tree, 'days-4')).toBe(true);
  expect(checked(tree, 'equip-dumbbells')).toBe(true);
  expect(checked(tree, 'avoid-knees')).toBe(true);
  expect(has(tree, 'avoid-locked-note')).toBe(true);
  await press(tree, 'avoid-knees'); // locked: stays ticked
  expect(checked(tree, 'avoid-knees')).toBe(true);
  await press(tree, 'avoid-back'); // an extra area can be added for this week, and removed again
  expect(checked(tree, 'avoid-back')).toBe(true);
  await press(tree, 'avoid-back');
  expect(checked(tree, 'avoid-back')).toBe(false);
  await press(tree, 'preview-draft');
  // Thursday: Thu–Sun are left, and a beginner never trains more than 2 days in a row, so 3 of the 4 fit.
  expect(nativeRows(tree, 'draft-row')).toHaveLength(3);
  expect(text(tree)).not.toContain('Lower-body foundations');
});

test('a pain week from check-in gives a lighter draft and says why', async () => {
  const { tree } = await render();
  getAdjustment = () => ({ loadAdjust: -0.3 });
  await press(tree, 'tab-plan');
  await press(tree, 'build-week'); // empty profile → defaults, 3 days
  await press(tree, 'preview-draft');
  expect(nativeRows(tree, 'draft-row')).toHaveLength(2);
  expect(byId(tree, 'draft-adjust-note').props.children).toContain('pain');
});

test('workout and planned-session start callbacks carry the owner IDs', async () => {
  await hydrate(null);
  const store = getStore();
  const onStart = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => { tree = ReactTestRenderer.create(<WorkoutsScreen store={store} onStart={onStart} />); });
  await press(tree, 'workout-tpl-upper');
  await press(tree, 'start-workout');
  expect(onStart).toHaveBeenLastCalledWith('tpl-upper');
  const added = store.addSession({ workoutId: 'tpl-upper', date: TODAY });
  if (!added.ok) throw new Error(added.reason);
  await ReactTestRenderer.act(async () => { tree.unmount(); tree = ReactTestRenderer.create(<PlanScreen store={store} today={TODAY} onStart={onStart} />); });
  await press(tree, `session-${added.session.id}`);
  await press(tree, 'start-session');
  expect(onStart).toHaveBeenLastCalledWith(added.session.id);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Plan: build your own combination, saved as your workout and planned on that day', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'add-2026-11-13');
  await press(tree, 'add-tab-build');
  expect(byId(tree, 'combo-add').props.disabled).toBe(true);
  await press(tree, 'combo-goblet-squat');
  await press(tree, 'combo-biceps-curl');
  expect(text(tree)).toContain('1. Goblet Squat');
  expect(text(tree)).toContain('2. Biceps Curl');
  await ReactTestRenderer.act(async () => {
    byId(tree, 'combo-name').props.onChangeText('Leg + arm day');
  });
  await press(tree, 'combo-add');
  expect(byId(tree, 'plan-status').props.children).toBe('Added Leg + arm day.');
  expect(byId(tree, 'day-2026-11-13').findAllByProps({ children: 'Leg + arm day' }).length).toBeGreaterThan(0);

  const mine = getStore().listWorkouts().find(w => w.title === 'Leg + arm day');
  expect(mine?.source).toBe('custom');
  expect(mine?.items.map(i => i.exerciseId)).toEqual(['goblet-squat', 'biceps-curl']);

  // It can be picked again from saved workouts, and the builder starts empty next time.
  await press(tree, 'add-2026-11-14');
  expect(has(tree, `pick-${mine!.id}`)).toBe(true);
  await press(tree, 'add-tab-build');
  expect(byId(tree, 'combo-add').props.disabled).toBe(true);
});

test('Workouts: Quick 1 exercise picker warns on painful regions and starts without creating a custom workout', async () => {
  await render();
  const store = getStore();
  const beforeCount = store.listWorkouts().length;
  const onStartExercise = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <WorkoutsScreen
        store={store}
        onStart={onStart}
        onStartExercise={onStartExercise}
        exerciseCautionRegions={{ recentPain: ['knees'] }}
      />,
    );
  });

  await press(tree, 'quick-pick-exercise');
  await ReactTestRenderer.act(async () => {
    byId(tree, 'quick-exercise-search').props.onChangeText('goblet');
  });
  expect(has(tree, 'quick-ex-goblet-squat')).toBe(true);
  expect(has(tree, 'quick-caution-goblet-squat')).toBe(true);
  expect(has(tree, 'quick-ex-biceps-curl')).toBe(false);
  await press(tree, 'quick-ex-goblet-squat');
  expect(has(tree, 'quick-caution-confirm')).toBe(true);
  await press(tree, 'quick-caution-confirm');
  expect(onStartExercise).toHaveBeenLastCalledWith('goblet-squat');
  expect(store.listWorkouts().length).toBe(beforeCount);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Plan: the Workout library card opens the library, and is hidden when there is no way to open it', async () => {
  await render();
  const store = getStore();
  const onOpenLibrary = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<PlanScreen store={store} today={TODAY} onOpenLibrary={onOpenLibrary} />);
  });
  expect(has(tree, 'open-library')).toBe(true);
  await press(tree, 'open-library');
  expect(onOpenLibrary).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => tree.unmount());

  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<PlanScreen store={store} today={TODAY} />);
  });
  expect(has(tree, 'open-library')).toBe(false);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Workouts: routine cards show a difficulty badge and the filters narrow the list', async () => {
  const { tree } = await render();
  expect(byId(tree, 'workout-level-tpl-upper').findAllByProps({ children: 'Hard' }).length).toBeGreaterThan(0);
  expect(byId(tree, 'workout-level-tpl-bodyweight').findAllByProps({ children: 'Easy' }).length).toBeGreaterThan(0);

  await press(tree, 'routine-filter-toggle');
  await press(tree, 'filter-level-1');
  expect(has(tree, 'workout-tpl-bodyweight')).toBe(true);
  expect(has(tree, 'workout-tpl-upper')).toBe(false);

  await press(tree, 'filter-clear');
  expect(has(tree, 'workout-tpl-upper')).toBe(true);

  // an impossible combination shows the empty message, not a blank page
  await press(tree, 'filter-level-3');
  await press(tree, 'filter-more');
  await press(tree, 'filter-equipment-none');
  expect(has(tree, 'routine-empty')).toBe(true);
});

test('Workouts: the quick exercise picker filters by level, muscle and equipment, and hides unsafe exercises', async () => {
  await render();
  const store = getStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <WorkoutsScreen store={store} onStart={onStart} onStartExercise={jest.fn()} exerciseCautionRegions={{ profile: ['knees'] }} />,
    );
  });
  await press(tree, 'quick-pick-exercise');
  expect(has(tree, 'quick-ex-bench-press')).toBe(true);
  expect(byId(tree, 'quick-level-bench-press').findAllByProps({ children: 'Hard' }).length).toBeGreaterThan(0);

  await press(tree, 'filter-level-3');
  expect(has(tree, 'quick-ex-bench-press')).toBe(true);
  expect(has(tree, 'quick-ex-chair-squat')).toBe(false);

  await press(tree, 'filter-clear');
  await press(tree, 'filter-level-1');
  await press(tree, 'filter-more'); // muscle and equipment rows
  await press(tree, 'filter-muscle-core');
  await press(tree, 'filter-equipment-none');
  expect(has(tree, 'quick-ex-glute-bridge')).toBe(true);
  expect(has(tree, 'quick-ex-dead-bug')).toBe(false); // core, but level 2

  await press(tree, 'filter-clear');
  expect(has(tree, 'quick-ex-chair-squat')).toBe(true);
  await press(tree, 'filter-safe'); // knees are on the user's avoid list
  expect(has(tree, 'quick-ex-chair-squat')).toBe(false);
  expect(has(tree, 'quick-ex-biceps-curl')).toBe(true);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Workouts: the "Safe for me" chip only appears when the user has regions to avoid', async () => {
  await render();
  const store = getStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<WorkoutsScreen store={store} onStart={onStart} onStartExercise={jest.fn()} />);
  });
  await press(tree, 'quick-pick-exercise');
  expect(has(tree, 'filter-level-1')).toBe(true);
  expect(has(tree, 'filter-safe')).toBe(false);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('WorkoutDetail: shows the workout level, per-exercise badges, and filters the add-exercise list', async () => {
  await render();
  const store = getStore();
  const w = store.createWorkout({ title: 'Mine', items: [{ exerciseId: 'chair-squat' }] })!;
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<WorkoutsScreen store={store} onStart={onStart} />);
  });
  await press(tree, `workout-${w.id}`);
  expect(byId(tree, 'workout-level').findAllByProps({ children: 'Easy' }).length).toBeGreaterThan(0);
  expect(has(tree, 'item-level-0')).toBe(true);

  await press(tree, 'add-exercise');
  expect(has(tree, 'exercise-bench-press')).toBe(true);
  expect(has(tree, 'exercise-chair-squat')).toBe(false); // already in the workout
  await press(tree, 'filter-level-1');
  expect(has(tree, 'exercise-bench-press')).toBe(false);
  expect(has(tree, 'exercise-wall-push-up')).toBe(true);
  await press(tree, 'exercise-wall-push-up');
  expect(byId(tree, 'detail-status').props.children).toContain('added');
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Plan: the 1 exercise tab has the same filters and badges', async () => {
  await render();
  const store = getStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<PlanScreen store={store} today={TODAY} />);
  });
  await press(tree, `add-${TODAY}`);
  await press(tree, 'add-tab-exercise');
  expect(byId(tree, 'plan-level-bench-press').findAllByProps({ children: 'Hard' }).length).toBeGreaterThan(0);
  await press(tree, 'filter-level-3');
  expect(has(tree, 'plan-ex-bench-press')).toBe(true);
  expect(has(tree, 'plan-ex-wall-push-up')).toBe(false);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Plan: 1 exercise tab warns on painful regions and adds a single exercise to a day', async () => {
  await render();
  const store = getStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <PlanScreen
        store={store}
        today={TODAY}
        exerciseCautionRegions={{ recentPain: ['knees'] }}
      />,
    );
  });

  await press(tree, 'add-2026-11-13');
  await press(tree, 'add-tab-exercise');
  await ReactTestRenderer.act(async () => {
    byId(tree, 'plan-exercise-search').props.onChangeText('goblet');
  });
  expect(has(tree, 'plan-ex-caution-goblet-squat')).toBe(true);
  await press(tree, 'plan-ex-goblet-squat');
  expect(has(tree, 'plan-caution-confirm')).toBe(true);
  await press(tree, 'plan-caution-confirm');
  expect(byId(tree, 'plan-status').props.children).toBe('Added Goblet Squat.');
  expect(byId(tree, 'day-2026-11-13').findAllByProps({ children: 'Goblet Squat' }).length).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('Plan: Saved workouts warn about areas to avoid before adding, like a single exercise', async () => {
  await render();
  const store = getStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <PlanScreen store={store} today={TODAY} exerciseCautionRegions={{ profile: ['knees'] }} />,
    );
  });
  const plannedOn = (day: string) => store.getWeekSchedule(store.weekStartOf(day) as string).filter(s => s.date === day).length;
  const before = plannedOn(TODAY);

  await press(tree, `add-${TODAY}`);
  // Lower Body has squats (knees); the core routine loads no avoided area.
  expect(has(tree, 'pick-caution-tpl-lower')).toBe(true);
  expect(has(tree, 'pick-caution-tpl-core')).toBe(false);
  await press(tree, 'pick-tpl-lower');
  expect(has(tree, 'plan-workout-caution-confirm')).toBe(true);
  expect(plannedOn(TODAY)).toBe(before);

  // Cancel goes back to the list without adding anything.
  await press(tree, 'plan-workout-caution-cancel');
  expect(has(tree, 'pick-tpl-lower')).toBe(true);
  expect(plannedOn(TODAY)).toBe(before);

  await press(tree, 'pick-tpl-lower');
  await press(tree, 'plan-workout-caution-confirm');
  expect(byId(tree, 'plan-status').props.children).toBe('Added Lower Body.');
  expect(plannedOn(TODAY)).toBe(before + 1);
  await ReactTestRenderer.act(async () => tree.unmount());
});

// The last add path without the area warning (#130 bug 7 covered saved workouts and single exercises).
test('Plan: Build your own warns when a ticked exercise loads an area to avoid, without blocking', async () => {
  await render();
  const store = getStore();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <PlanScreen store={store} today={TODAY} exerciseCautionRegions={{ profile: ['knees'] }} />,
    );
  });
  await press(tree, `add-${TODAY}`);
  await press(tree, 'add-tab-build');
  await press(tree, 'combo-biceps-curl');
  expect(has(tree, 'combo-caution')).toBe(false);
  await press(tree, 'combo-goblet-squat');
  expect(byId(tree, 'combo-caution').props.children.join('')).toContain('knees');
  expect(byId(tree, 'combo-add').props.disabled).toBe(false);
  // Unticking the squat clears the warning again.
  await press(tree, 'combo-goblet-squat');
  expect(has(tree, 'combo-caution')).toBe(false);
  await ReactTestRenderer.act(async () => tree.unmount());
});

test('WorkoutDetail warns on recent pain or avoided regions without blocking Start, and clears when offending exercises are removed', async () => {
  await hydrate(null);
  const store = getStore();
  const startCb = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <WorkoutsScreen
        store={store}
        onStart={startCb}
        cautionRegions={{ recentPain: ['knees'], profile: ['wrists'] }}
      />,
    );
  });

  // Lower Body has goblet-squat (knees) → banner + item caution shown, Start still works.
  await press(tree, 'workout-tpl-lower');
  expect(has(tree, 'pain-warning-banner')).toBe(true);
  expect(text(tree)).toContain('knees');
  expect(has(tree, 'item-caution-0')).toBe(true);
  await press(tree, 'start-workout');
  expect(startCb).toHaveBeenLastCalledWith('tpl-lower');

  // A workout with no knee/wrist exercises (Core) shows no warning banner.
  await press(tree, 'back');
  await press(tree, 'workout-tpl-core');
  expect(has(tree, 'pain-warning-banner')).toBe(false);

  // Create a custom workout with one knee exercise + one core exercise; removing the knee exercise clears the banner.
  await press(tree, 'back');
  const custom = store.createWorkout({
    title: 'Knee check',
    items: [
      { exerciseId: 'chair-squat', sets: 2, reps: '10', rest: 60 },
      { exerciseId: 'dead-bug', sets: 2, reps: '8', rest: 45 },
    ],
  });
  await ReactTestRenderer.act(async () => {
    tree.unmount();
    tree = ReactTestRenderer.create(
      <WorkoutsScreen
        store={store}
        onStart={startCb}
        cautionRegions={{ profile: ['knees'] }}
      />,
    );
  });
  await press(tree, `workout-${custom!.id}`);
  expect(has(tree, 'pain-warning-banner')).toBe(true);
  expect(text(tree)).toContain('areas to avoid');
  await press(tree, 'remove-0');
  expect(has(tree, 'pain-warning-banner')).toBe(false);
  await ReactTestRenderer.act(async () => tree.unmount());
});

// ---- #40 empty week, #21 check-in → next week ----

test('Plan: a new user sees an empty-week hint pointing to Build my week; it goes once a session is planned', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  expect(nativeRows(tree, 'plan-empty')).toHaveLength(1);
  await press(tree, 'build-week');
  await press(tree, 'preview-draft');
  await press(tree, 'apply-draft');
  expect(nativeRows(tree, 'plan-empty')).toHaveLength(0);
});

/** A finished workout last week (the week before TODAY's) with a check-in at this effort. */
function lastWeekCheckIn(rpe: number) {
  write(KEYS.history, [
    { id: 'hs-last', sessionId: null, workoutId: 'tpl-upper', date: '2026-11-04', durationSec: 1800, stoppedByPain: false, sets: [] },
  ]);
  submitCheckIn({ historyId: 'hs-last', rpe, discomfort: [], scores: {}, note: '' }, false, new Date(2026, 10, 4, 19, 0));
}

/** Build my week, then return the minutes of the draft Plan actually generated. */
async function draftMinutes(tree: ReactTestRenderer.ReactTestRenderer) {
  const spy = jest.spyOn(getStore(), 'generateDraft');
  try {
    await press(tree, 'build-week');
    await press(tree, 'preview-draft');
    // The first call is the draft itself. An easy week asks once more for the normal week, to say
    // "a bit longer" only when the minutes really went up.
    expect(spy).toHaveBeenCalled();
    return spy.mock.results[0].value!.adjust.minutes;
  } finally {
    spy.mockRestore();
  }
}

test('check-in RPE 10 last week → a lighter week, with the reason from the check-in', async () => {
  const { tree } = await render();
  profile = { goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] };
  getAdjustment = getNextWeekAdjustment;
  lastWeekCheckIn(10);
  await press(tree, 'tab-plan');
  expect(await draftMinutes(tree)).toBeLessThan(45);
  const note = byId(tree, 'draft-adjust-note').props.children as string;
  expect(note).toContain('Last week felt very hard (average effort 10/10).');
  expect(note).toContain('Each workout this week has fewer sets or is a few minutes shorter.');
});

test('check-in RPE 2 last week → a slightly harder week', async () => {
  const { tree } = await render();
  profile = { goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] };
  getAdjustment = getNextWeekAdjustment;
  lastWeekCheckIn(2);
  await press(tree, 'tab-plan');
  expect(await draftMinutes(tree)).toBeGreaterThan(45);
  expect(byId(tree, 'draft-adjust-note').props.children).toContain('a bit longer');
});

test('check-in RPE 6 last week → no change and no note', async () => {
  const { tree } = await render();
  profile = { goal: 'habit', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] };
  getAdjustment = getNextWeekAdjustment;
  lastWeekCheckIn(6);
  await press(tree, 'tab-plan');
  expect(await draftMinutes(tree)).toBe(45);
  expect(has(tree, 'draft-adjust-note')).toBe(false);
});

test('areas with pain last week are ticked and locked for this week only, with a note', async () => {
  const { tree } = await render();
  getAdjustment = () => ({ loadAdjust: -0.3, reason: 'pain', message: 'You reported pain in your knees last week.', avoidRegions: ['knees'] });
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  expect(checked(tree, 'avoid-knees')).toBe(true);
  expect(has(tree, 'avoid-pain-note')).toBe(true);
  expect(has(tree, 'avoid-locked-note')).toBe(false); // nothing comes from the profile
  await press(tree, 'avoid-knees'); // locked
  expect(checked(tree, 'avoid-knees')).toBe(true);
  await press(tree, 'preview-draft');
  expect(byId(tree, 'draft-adjust-note').props.children).toBe(
    'You reported pain in your knees last week. This week has one session fewer, and each workout has fewer sets.',
  );
});

test('adjustNote falls back to a general reason when none comes with the adjustment', () => {
  expect(adjustNote('hard')).toBe('Last week felt hard. Each workout this week has one set less.');
  expect(adjustNote('pain')).toBe('You reported pain last week. This week has one session fewer, and each workout has two sets less.');
  expect(adjustNote('easy', '  ')).toBe('Last week felt easy. This week’s workouts are a bit longer.');
});

test('the adjust note says what really changed in this week', () => {
  const facts = { fewerSessions: true, dose: 'sets' as const, longer: true };
  // Two days a week already: a pain week cannot drop a session, so it does not say so.
  expect(adjustEffect('pain', { ...facts, fewerSessions: false })).toBe('Each workout this week has two sets less.');
  // Walks and cardio have timed blocks, not sets.
  expect(adjustEffect('hard', { ...facts, dose: 'timed' })).toBe('Each workout this week is a few minutes shorter.');
  expect(adjustEffect('pain', { ...facts, dose: 'mixed' })).toBe(
    'This week has one session fewer, and each workout has two sets less or is a few minutes shorter.',
  );
  // An easy week that came out the same as a normal week says nothing.
  expect(adjustEffect('easy', { ...facts, longer: false })).toBe('');
  expect(adjustNote('easy', 'Last week felt easy.', { ...facts, longer: false })).toBe('');
});

test('a hard week shows the lighter minutes on the draft and on the planned sessions', async () => {
  const { tree } = await render();
  profile = { goal: 'strength', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] };
  getAdjustment = () => ({ loadAdjust: -0.2, message: 'Last week felt very hard.' });
  const store = getStore();
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  await press(tree, 'preview-draft');
  const shown = tree.root.findAll(n => n.props.testID === 'draft-minutes' && typeof n.type === 'string').map(n => n.props.children as string);
  expect(shown).toHaveLength(3);
  for (const text of shown) expect(text).toMatch(/^about \d+ min · lighter$/);
  await press(tree, 'apply-draft');
  const planned = store.getWeekSchedule(store.weekStartOf(TODAY)!);
  expect(planned.length).toBeGreaterThan(0);
  for (const s of planned) {
    expect(s.light).toBe(1);
    const w = store.getWorkout(s.workoutId)!;
    const lighter = store.estimateMinutes(store.sessionWorkout(w, s));
    expect(lighter).toBeLessThan(store.estimateMinutes(store.sessionWorkout(w, { extra: s.extra })));
    const card = tree.root.findAll(n => n.props.testID === `session-${s.id}`)[0];
    expect(JSON.stringify(card.findAllByType('Text' as any).map(t => t.props.children))).toContain(`${lighter} min · lighter`);
  }
});

describe('Plan: AI week suggestion', () => {
  async function renderPlan(suggest: (draft: any, experience: string) => Promise<any>, aiLimit?: { left: () => number; perWeek: number }) {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <PlanScreen store={getStore()} today={TODAY} onStart={onStartSession} getProfile={() => ({ goal: 'habit', experience: 'intermediate', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] })} savePreferences={saveProfilePreferences} suggest={suggest} aiLimit={aiLimit} />,
      );
    });
    return tree;
  }

  test('shows the on-device week at once, then the AI version with its reasons', async () => {
    await hydrate(null);
    let resolve!: (v: any) => void;
    const suggest = jest.fn(() => new Promise(r => { resolve = r; }));
    const tree = await renderPlan(suggest);
    await press(tree, 'build-week');
    await press(tree, 'preview-draft');
    expect(has(tree, 'draft-ai-loading')).toBe(true);
    const ruleRows = tree.root.findAllByProps({ testID: 'draft-row' }).filter(n => typeof n.type === 'string').length;
    expect(ruleRows).toBe(3); // usable before the AI answers
    const [draft, experience] = suggest.mock.calls[0] as unknown as [any, string];
    expect(experience).toBe('intermediate');
    await ReactTestRenderer.act(async () => {
      resolve({
        draft: { ...draft, sessions: [{ workoutId: draft.sessions[0].workoutId, date: '2026-11-10', time: null }, { workoutId: draft.sessions[0].workoutId, date: '2026-11-12', time: null }, { workoutId: draft.sessions[0].workoutId, date: '2026-11-15', time: null }] },
        summary: 'Rest days between every session.',
        reasons: { '2026-11-10': 'Ease in after the weekend.' },
        model: 'test',
      });
    });
    expect(has(tree, 'draft-ai-loading')).toBe(false);
    expect(text(tree)).toContain('Rest days between every session.');
    expect(text(tree)).toContain('Ease in after the weekend.');
    await press(tree, 'apply-draft');
    const planned = getStore().getWeekSchedule('2026-11-09').map(s => s.date);
    expect(planned).toEqual(expect.arrayContaining(['2026-11-10', '2026-11-12', '2026-11-15']));
  });

  test('when the AI fails, the on-device week stays and nothing scary is shown', async () => {
    await hydrate(null);
    const tree = await renderPlan(() => Promise.resolve(null));
    await press(tree, 'build-week');
    await press(tree, 'preview-draft');
    expect(has(tree, 'draft-ai-loading')).toBe(false);
    expect(has(tree, 'draft-ai-summary')).toBe(false);
    expect(tree.root.findAllByProps({ testID: 'draft-row' }).filter(n => typeof n.type === 'string').length).toBe(3);
  });

  test('shows how many AI suggestions are left, and uses the rules once they run out', async () => {
    await hydrate(null);
    let left = 1;
    const suggest = jest.fn(async (draft: any) => { left = 0; return { draft, summary: 'AI week', reasons: {}, model: 'm', left: 0 }; });
    const tree = await renderPlan(suggest, { left: () => left, perWeek: 3 });
    await press(tree, 'build-week');
    expect(text(tree)).toContain('AI suggestions left this week: 1 of 3');
    await press(tree, 'preview-draft');
    expect(suggest).toHaveBeenCalledTimes(1);
    await press(tree, 'change-draft-answers');
    expect(text(tree)).toContain('used up');
    await press(tree, 'preview-draft');
    expect(suggest).toHaveBeenCalledTimes(1); // not called again
    expect(has(tree, 'draft-ai-limit')).toBe(true);
    expect(tree.root.findAllByProps({ testID: 'draft-row' }).filter(n => typeof n.type === 'string').length).toBe(3);
  });

  test('a late AI answer after "Use this plan" does not change the applied week', async () => {
    await hydrate(null);
    let resolve!: (v: any) => void;
    const tree = await renderPlan(() => new Promise(r => { resolve = r; }));
    await press(tree, 'build-week');
    await press(tree, 'preview-draft');
    await press(tree, 'apply-draft');
    const before = getStore().getWeekSchedule('2026-11-09').map(s => s.date).sort();
    await ReactTestRenderer.act(async () => resolve({ draft: { weekStart: '2026-11-09', sessions: [] }, summary: 'late', reasons: {}, model: 'x' }));
    expect(getStore().getWeekSchedule('2026-11-09').map(s => s.date).sort()).toEqual(before);
    expect(text(tree)).not.toContain('late');
  });
});

describe('Plan redesign: muscles, compact days, menu', () => {
  const hostCount = (tree: ReactTestRenderer.ReactTestRenderer, id: string) =>
    tree.root.findAllByProps({ testID: id }).filter(n => typeof n.type === 'string').length;

  test('an empty week shows one build card and compact rest rows, no muscle map', async () => {
    const { tree } = await render();
    await press(tree, 'tab-plan');
    expect(hostCount(tree, 'plan-empty')).toBe(1);
    expect(has(tree, 'week-muscles')).toBe(false);
    expect(text(tree)).toContain('nothing planned yet');
    expect(text(tree)).not.toContain('Add something if you feel like it');
    expect(text(tree)).toContain('"Rest"');
  });

  test('a planned week shows the summary, the week heatmap and muscle chips on each card', async () => {
    const { tree } = await render();
    await press(tree, 'tab-plan');
    await press(tree, 'add-2026-11-13');
    await press(tree, 'pick-tpl-upper');
    expect(has(tree, 'week-muscles')).toBe(true);
    expect(text(tree)).toMatch(/0 of 1 done · \d+ min planned/);
    const id = getStore().getWeekSchedule('2026-11-09')[0].id;
    const chips = JSON.stringify(byId(tree, `muscles-${id}`).findAllByType(Text).map(t => t.props.children));
    expect(chips).toContain('Shoulders'); // the two most-worked main muscles, then "+N"
    expect(chips).toContain('"+"');
    // An upper-body week leaves the legs untouched, and says so in everyday words.
    const note = JSON.stringify(byId(tree, 'week-untouched').props.children);
    expect(note).toContain('Blue areas get no work this week');
    expect(note).toContain('front of the thighs');
    expect(note).not.toContain('Quads');
  });

  test('tapping a session shows what it works, with the exercises behind it', async () => {
    const { tree } = await render();
    await press(tree, 'tab-plan');
    await press(tree, 'add-2026-11-13');
    await press(tree, 'pick-tpl-upper');
    const id = getStore().getWeekSchedule('2026-11-09')[0].id;
    await press(tree, `session-${id}`);
    const sheet = JSON.stringify(tree.toJSON()).slice(JSON.stringify(tree.toJSON()).indexOf('session-muscles'));
    expect(sheet).toContain('Main · ');
    expect(sheet).toContain('Chest');
    expect(sheet).toContain('Bench Press');
  });

  test("today's planned session has a Start button right on the card", async () => {
    const { tree } = await render();
    await press(tree, 'tab-plan');
    await press(tree, `add-${TODAY}`);
    await press(tree, 'pick-tpl-core');
    const id = getStore().getWeekSchedule('2026-11-09')[0].id;
    await press(tree, `start-${id}`);
    expect(onStartSession).toHaveBeenCalledWith(id);
  });

  test('Rebuild this week replaces planned sessions instead of adding to them, and says so first', async () => {
    const { tree } = await render();
    await press(tree, 'tab-plan');
    await press(tree, 'add-2026-11-14');
    await press(tree, 'pick-tpl-core');
    await press(tree, 'build-week'); // via the week menu now
    await press(tree, 'preview-draft');
    expect(has(tree, 'draft-replace-note')).toBe(true);
    await press(tree, 'apply-draft');
    const planned = getStore().getWeekSchedule('2026-11-09').filter(s => s.status === 'planned');
    expect(planned).toHaveLength(3); // the suggested 3, not 3 + the old one
    expect(byId(tree, 'plan-status').props.children).toContain('replacing 1 planned');
  });

  test('an empty week can copy last week in one tap, onto the days still ahead', async () => {
    const { tree } = await render();
    getStore().addSession({ workoutId: 'tpl-core', date: '2026-11-03', time: null }); // Tue: this Tue is over
    getStore().addSession({ workoutId: 'tpl-core', date: '2026-11-06', time: null }); // Fri
    await press(tree, 'tab-plan');
    await press(tree, 'copy-last-week');
    expect(getStore().getWeekSchedule('2026-11-09').map(s => s.date)).toEqual(['2026-11-13']);
  });
});

test('Build my week offers "No equipment", selected while nothing is ticked, and it clears the others', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  const selected = (id: string) => byId(tree, id).props.selected;
  expect(selected('equip-none')).toBe(true); // a new user owns nothing yet
  await press(tree, 'equip-mat');
  expect(selected('equip-none')).toBe(false);
  expect(selected('equip-mat')).toBe(true);
  await press(tree, 'equip-none');
  expect(selected('equip-none')).toBe(true);
  expect(selected('equip-mat')).toBe(false);
  // The suggested week then only uses workouts that need no equipment.
  const spy = jest.spyOn(getStore(), 'generateDraft');
  try {
    await press(tree, 'preview-draft');
    expect(spy.mock.calls[0][0].equipment).toEqual([]);
  } finally {
    spy.mockRestore();
  }
});

test('Plan opened with build: true shows the Build my week questions straight away, once', async () => {
  await hydrate(null);
  const opened = jest.fn();
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <PlanScreen store={getStore()} today={TODAY} onStart={onStartSession} openBuilder onBuilderOpened={opened} />,
    );
  });
  expect(has(tree, 'preview-draft')).toBe(true);
  expect(opened).toHaveBeenCalledTimes(1);
});

test('the experience level picked in Build my week reaches the suggestion', async () => {
  const { tree } = await render();
  profile = { goal: 'strength', experience: 'advanced', daysPerWeek: 3, minutes: 45, equipment: [], avoidRegions: [] };
  await press(tree, 'tab-plan');
  const spy = jest.spyOn(getStore(), 'generateDraft');
  try {
    await press(tree, 'build-week');
    await press(tree, 'preview-draft');
    expect(spy.mock.calls.at(-1)![0].experience).toBe('advanced');
  } finally {
    spy.mockRestore();
  }
});

test('built midweek, the plan starts today: no sessions land on days already over', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  await press(tree, 'preview-draft');
  // TODAY is Thursday 2026-11-12: 3 sessions go on Thu, Sat, Sun, the first labelled "Today".
  const days = tree.root.findAll(n => n.props.testID === 'draft-day' && typeof n.type === 'string');
  expect(days).toHaveLength(3);
  expect(JSON.stringify(days[0].props.children)).toContain('Today');
  await press(tree, 'apply-draft');
  const planned = getStore().getWeekSchedule('2026-11-09').map(s => s.date).sort();
  expect(planned).toEqual(['2026-11-12', '2026-11-14', '2026-11-15']);
});

test('with fewer days left than sessions, the builder says so and can plan next week instead', async () => {
  const { tree } = await render();
  profile = { goal: 'habit', daysPerWeek: 5, minutes: 30, equipment: [], avoidRegions: [], trainingPlanConfigured: true };
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  // A configured profile goes straight to the preview: only Thu–Sun are left, and a beginner
  // keeps a rest day after 2 days in a row (QA bug 16), so Thu, Fri and Sun.
  expect(byId(tree, 'draft-missed-note').props.children.join('')).toContain('To keep rest days between workouts, this week has 3 of your 5 sessions.');
  expect(nativeRows(tree, 'draft-day').map(n => JSON.stringify(n.props.children))).toEqual([
    expect.stringContaining('Nov 12'),
    expect.stringContaining('Nov 13'),
    expect.stringContaining('Nov 15'),
  ]);
  await press(tree, 'plan-next-week');
  expect(byId(tree, 'week-label').props.children).toBe('Next week');
  expect(has(tree, 'draft-missed-note')).toBe(false);
  expect(tree.root.findAll(n => n.props.testID === 'draft-row' && typeof n.type === 'string')).toHaveLength(5);
  await press(tree, 'apply-draft');
  expect(getStore().getWeekSchedule('2026-11-16')).toHaveLength(5);
});

test('Build my week gives every session the usual training time, so reminders can fire', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  // Never asked before: Evening 19:00 is picked so reminders work out of the box.
  expect(byId(tree, 'train-time-19:00').props.selected).toBe(true);
  await press(tree, 'train-time-07:00');
  await press(tree, 'preview-draft');
  expect(text(tree)).toContain('07:00');
  await press(tree, 'apply-draft');
  const week = getStore().getWeekSchedule('2026-11-09');
  expect(week.map(s => s.time)).toEqual(['07:00', '07:00', '07:00']);
  expect(getProfile().trainingTime).toBe('07:00');
  // With a time (and the default reminder on), each session in the future gets a reminder.
  const plan = notificationPlan(
    week.map(s => ({ id: s.id, date: s.date, time: s.time, status: s.status, title: 'x' })),
    [{ id: 'rm-default', sessionId: null, enabled: true, minutesBefore: 15 }],
    new Date(2026, 10, 12, 6, 0),
  );
  expect(plan).toHaveLength(3);
});

test('a timed plan switches the default reminder on, unless the user set it before', async () => {
  await hydrate(null);
  const onTimedPlan = jest.fn(enableDefaultReminderIfUnset);
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <PlanScreen store={getStore()} today={TODAY} onStart={onStartSession} openBuilder onTimedPlan={onTimedPlan} />,
    );
  });
  await press(tree, 'preview-draft');
  await press(tree, 'apply-draft');
  expect(onTimedPlan).toHaveBeenCalledTimes(1);
  expect(getReminder(null)).toMatchObject({ enabled: true, minutesBefore: 15 });
  // Switched off by the user: building again keeps it off.
  setReminder(null, { enabled: false, minutesBefore: 30 });
  expect(enableDefaultReminderIfUnset()).toBe(false);
  expect(getReminder(null)).toMatchObject({ enabled: false, minutesBefore: 30 });
  ReactTestRenderer.act(() => tree.unmount());
});

test('"No set time" is remembered and explains that reminders need a time', async () => {
  const { tree } = await render();
  await press(tree, 'tab-plan');
  await press(tree, 'build-week');
  await press(tree, 'train-time-none');
  expect(text(tree)).toContain('Without a time, FitLens can’t remind you');
  await press(tree, 'preview-draft');
  await press(tree, 'apply-draft');
  expect(getStore().getWeekSchedule('2026-11-09').every(s => s.time === null)).toBe(true);
  expect(getProfile().trainingTime).toBeNull();
});

describe('Plan: days that are over, the session sheet and overlapping times', () => {
  // render() empties storage, so every test starts with it and plans its sessions afterwards.
  beforeEach(async () => { await render(); });
  const renderPlan = async (props: Partial<React.ComponentProps<typeof PlanScreen>> = {}) => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(<PlanScreen store={getStore()} today={TODAY} onStart={jest.fn()} {...props} />);
    });
    return tree;
  };
  const plan = (date: string, time: string | null = null, workoutId = 'tpl-core') => {
    const r = getStore().addSession({ workoutId, date, time });
    if (!r.ok) throw new Error('setup');
    return r.session;
  };

  test('days already over have no + button; today and later do', async () => {
    const tree = await renderPlan();
    expect(has(tree, 'add-2026-11-10')).toBe(false);
    expect(has(tree, 'add-2026-11-11')).toBe(false);
    expect(has(tree, `add-${TODAY}`)).toBe(true);
    expect(has(tree, 'add-2026-11-15')).toBe(true);
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('the sheet offers only days still ahead (plus the current one) and Mark as done only once the day has come', async () => {
    const future = plan('2026-11-14');
    const today = plan(TODAY);
    const tree = await renderPlan();
    await press(tree, `session-${future.id}`);
    expect(has(tree, 'day-chip-2026-11-10')).toBe(false);
    expect(has(tree, `day-chip-${TODAY}`)).toBe(true);
    expect(has(tree, 'mark-done')).toBe(false);
    await press(tree, `session-${today.id}`);
    expect(has(tree, 'mark-done')).toBe(true);
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('a done session is read-only; one marked by hand can be marked as not done', async () => {
    const byHand = plan(TODAY);
    getStore().markSessionDone(byHand.id);
    const recorded = plan('2026-11-11');
    getStore().markSessionDone(recorded.id);
    const tree = await renderPlan({ sessionHasWorkout: id => id === recorded.id });

    await press(tree, `session-${recorded.id}`);
    expect(has(tree, 'save-session')).toBe(false);
    expect(has(tree, `day-chip-${TODAY}`)).toBe(false);
    expect(has(tree, 'mark-not-done')).toBe(false);
    expect(JSON.stringify(byId(tree, 'done-note').props.children)).toContain('delete it there');

    await press(tree, `session-${byHand.id}`);
    await press(tree, 'mark-not-done');
    expect(getStore().getWeekSchedule('2026-11-09').find(s => s.id === byHand.id)?.status).toBe('planned');
    expect(byId(tree, 'plan-status').props.children).toBe('Marked as not done.');
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('without History info no done session offers an undo', async () => {
    const s = plan(TODAY);
    getStore().markSessionDone(s.id);
    const tree = await renderPlan();
    await press(tree, `session-${s.id}`);
    expect(has(tree, 'mark-not-done')).toBe(false);
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('Remove from plan asks first; Keep it changes nothing', async () => {
    const s = plan('2026-11-14');
    const tree = await renderPlan();
    const exists = () => getStore().getWeekSchedule('2026-11-09').some(x => x.id === s.id);
    await press(tree, `session-${s.id}`);
    await press(tree, 'remove-session');
    expect(exists()).toBe(true);
    await press(tree, 'remove-cancel');
    expect(exists()).toBe(true);
    await press(tree, `session-${s.id}`);
    await press(tree, 'remove-session');
    await press(tree, 'remove-confirm');
    expect(exists()).toBe(false);
    expect(byId(tree, 'plan-status').props.children).toBe('Removed from your plan.');
    await ReactTestRenderer.act(async () => tree.unmount());
  });

  test('a time that overlaps another workout that day is flagged but can still be saved', async () => {
    plan('2026-11-14', '18:00', 'tpl-upper');
    const second = plan('2026-11-14', null, 'tpl-core');
    const tree = await renderPlan();
    await press(tree, `session-${second.id}`);
    expect(has(tree, 'edit-overlap')).toBe(false);
    clock.nextTime = '18:30';
    await press(tree, 'time-other');
    expect(has(tree, 'edit-overlap')).toBe(true);
    expect(byId(tree, 'edit-overlap').props.children).toContain('Upper Body at 18:00');
    await press(tree, 'save-session');
    expect(byId(tree, 'plan-status').props.children).toBe('Saved.');
    await ReactTestRenderer.act(async () => tree.unmount());
  });
});

test('overlappingSessions compares estimated time ranges, ignores untimed and skipped sessions', () => {
  const s = (id: string, time: string | null, status: 'planned' | 'done' | 'skipped' = 'planned') =>
    ({ id, workoutId: 'w', date: '2026-11-14', time, status });
  const list = [s('a', '18:00'), s('b', '19:30'), s('c', null), s('d', '18:10', 'skipped')];
  const mins = () => 60;
  const at = (time: string | null) =>
    overlappingSessions(list, { id: 'x', date: '2026-11-14', time, minutes: 30 }, mins).map(o => o.id);
  expect(at('18:30')).toEqual(['a']);
  expect(at('19:00')).toEqual([]);      // 19:00–19:30 starts as a ends and ends as b starts
  expect(at('19:15')).toEqual(['b']);
  expect(at('17:00')).toEqual([]);      // 17:00–17:30 ends before a starts
  expect(at(null)).toEqual([]);
});
