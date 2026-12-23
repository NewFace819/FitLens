import React from 'react';
import Renderer, {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { getStore } from '../src/modules/workouts/store';
import TrainingScreen from '../src/screens/workout';
import { hydrate, KEYS, type Persistence } from '../src/shared/storage';
import { getHistory, saveHistory } from '../src/modules/history/history';
import { getActiveTraining } from '../src/modules/training/training-service';
import { saveProfilePreferences } from '../src/modules/profile/profile';
import type { RootStackParamList } from '../src/shared/routes';
import { usePreventRemove } from '@react-navigation/native';
import { AppState } from 'react-native';
import { cameraTargetReps } from '../src/modules/training/camera-handoff';

const mockNav = { replace: jest.fn(), navigate: jest.fn(), setParams: jest.fn() };
let mockParams: RootStackParamList['Workout'];
jest.mock('../src/navigation', () => ({
  useAppNavigation: () => mockNav,
  useAppRoute: () => ({ params: mockParams }),
  goBackOrHome: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({ usePreventRemove: jest.fn() }));
// Native visual primitives are mocked, but the screen, set editor, models,
// repositories and completion service are the actual implementations.
jest.mock('../src/ui/components', () => {
  const { View, Text, Pressable } = require('react-native');
  return {
    Screen: ({ children, footer }: any) => (
      <View>
        {children}
        {footer}
      </View>
    ),
    TopBar: ({ title }: any) => <Text>{title}</Text>,
    Divider: () => <View />,
    Button: ({ title, ...props }: any) => (
      <Pressable {...props}>
        <Text>{title}</Text>
      </Pressable>
    ),
    ListRow: ({ label, ...props }: any) => (
      <Pressable {...props}>
        <Text>{label}</Text>
      </Pressable>
    ),
    Sheet: ({ visible, children }: any) => (visible ? <View>{children}</View> : null),
  };
});

let app: ReactTestRenderer;
let disk: Map<string, string>;
let persistence: Persistence;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-19T03:00:00Z'));
  jest.clearAllMocks();
  mockParams = undefined;
  disk = new Map();
  persistence = {
    loadAll: async () => [...disk],
    save: async (key, value) => {
      disk.set(key, value);
    },
    remove: async keys => {
      keys.forEach(key => disk.delete(key));
    },
  };
  await hydrate(persistence);
  await act(async () => {
    app = Renderer.create(<TrainingScreen />);
  });
});
afterEach(async () => {
  await act(async () => app.unmount());
  jest.useRealTimers();
});

const button = (title: string): ReactTestInstance =>
  app.root.findAll(
    node =>
      node.props.title === title && typeof node.props.onPress === 'function',
  )[0];
const click = async (title: string) => {
  const target = button(title);
  expect(target).toBeDefined();
  expect(target.props.disabled).not.toBe(true);
  await act(async () => {
    await target.props.onPress();
  });
};
const enter = async (label: string, value: string) => {
  const input = app.root.findAll(
    node =>
      node.props.accessibilityLabel === label &&
      typeof node.props.onChangeText === 'function',
  )[0];
  await act(async () => {
    input.props.onChangeText(value);
  });
};

const reopenTraining = async (params?: RootStackParamList['Workout']) => {
  await act(async () => app.unmount());
  mockParams = params;
  await act(async () => { app = Renderer.create(<TrainingScreen />); });
};

test('records a set, pauses/resumes and navigates only after durable Finish', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  expect(getActiveTraining()?.training.exercises[0].sets[0].done).toBe(true);
  await click('Pause');
  await act(async () => {
    jest.advanceTimersByTime(60000);
  });
  await click('Resume');
  await click('End workout');
  await click('End & save');
  expect(getHistory()).toHaveLength(1);
  expect(getHistory()[0].sets).toEqual([
    { exerciseId: getStore().getWorkout('tpl-upper')!.items[0].exerciseId, kg: 0, reps: 10 },
  ]);
  expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', {
    history: getHistory()[0].id,
    fromWorkout: true,
  });
  await hydrate(persistence);
  expect(getHistory()).toHaveLength(1);
  expect(getActiveTraining()).toBeNull();
});

test('failed Finish stays recoverable and Retry does not duplicate history', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '8');
  await click('Complete set');
  const save = persistence.save;
  persistence.save = async (key, value) => {
    if (key === KEYS.history) throw Error('Device full');
    await save(key, value);
  };
  await click('End workout');
  await click('End & save');
  expect(mockNav.replace).not.toHaveBeenCalled();
  expect(getActiveTraining()?.finishedAt).not.toBeNull();
  expect(getHistory()).toHaveLength(0);
  expect(button('Retry saving result')).toBeDefined();
  persistence.save = save;
  await click('Retry saving result');
  expect(getHistory()).toHaveLength(1);
  expect(mockNav.replace).toHaveBeenCalledTimes(1);
});

test('rapid edits and immediate pain stop preserve latest values while disk is delayed', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  let release!: () => void;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  const save = persistence.save;
  persistence.save = async (key, value) => {
    await gate;
    await save(key, value);
  };
  await enter('Set 1 weight in kg', '1');
  await enter('Set 1 weight in kg', '12');
  await enter('Set 1 repetitions', '9');
  await click('Complete set');
  await click('End workout');
  await click('Stop — I feel pain');
  expect(mockNav.replace).not.toHaveBeenCalled();
  expect(getHistory()).toHaveLength(0);
  expect(usePreventRemove).toHaveBeenLastCalledWith(true, expect.any(Function));
  await act(async () => {
    release();
  });
  expect(getHistory()[0].sets).toEqual([
    { exerciseId: getStore().getWorkout('tpl-upper')!.items[0].exerciseId, kg: 12, reps: 9 },
  ]);
  expect(getHistory()[0].stoppedByPain).toBe(true);
  expect(mockNav.replace).toHaveBeenCalledTimes(1);
});

test('reopening the screen restores a paused workout without counting background time', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  await click('Pause');
  const paused = getActiveTraining();
  await act(async () => app.unmount());
  await hydrate(persistence);
  jest.setSystemTime(new Date('2026-11-19T03:30:00Z'));
  await act(async () => { app = Renderer.create(<TrainingScreen />); });
  expect(button('Resume')).toBeDefined();
  await click('Resume');
  expect(getActiveTraining()?.elapsedMs).toBe(paused?.elapsedMs);
  expect(getActiveTraining()?.restMs).toBe(paused?.restMs);
  expect(getActiveTraining()?.training.exercises[0].sets[0].done).toBe(true);
});

test('launching a different workout requires an explicit choice', async () => {
  await click('Upper Body');
  await enter('Set 1 weight in kg', '20');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');

  await reopenTraining({ workout: 'tpl-lower' });
  expect(button('Undo set')).toBeUndefined();
  await click('Resume current workout');
  expect(button('Undo set')).toBeDefined();
  expect(getActiveTraining()?.workoutId).toBe('tpl-upper');

  await reopenTraining({ workout: 'tpl-lower' });
  await click('Discard and start selected workout');
  expect(getActiveTraining()?.workoutId).toBe('tpl-lower');
  expect(getHistory()).toHaveLength(0);
  expect(button('Resume current workout')).toBeUndefined();

  await click('End workout');
  await click('End & save');
  expect(JSON.stringify(app.toJSON())).toContain('Workout ended');
  await click('Done');
  await click('A fresh-air walk');
  expect(button('Complete set')).toBeDefined();
  expect(button('Resume current workout')).toBeUndefined();
});

test('timed walking records actual seconds and can reuse a previous duration', async () => {
  await click('A fresh-air walk');
  await enter('Set 1 duration', '5:60');
  expect(button('Complete set').props.disabled).toBe(true);
  await enter('Set 1 duration', '5:05');
  await click('Complete set');
  expect(getActiveTraining()?.training.exercises[0].sets[0]).toEqual({ durationSec: 305, done: true });
  await click('End workout');
  await click('End & save');
  await hydrate(persistence);
  expect(getHistory()[0].sets).toEqual([{ exerciseId: 'easy-walking-warm-up', durationSec: 305 }]);
  expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', { history: getHistory()[0].id, fromWorkout: true });

  await reopenTraining();
  await click('A fresh-air walk');
  await click('Use last time');
  expect(getActiveTraining()?.training.exercises[0].sets[0]).toEqual({ durationSec: 305, done: false });
});

// Camera hand-off (#32, #33). Camera returns with
// navigate({ name: 'Workout', params: { cameraReps }, merge: true }), which re-renders
// this same screen with new params; app.update() stands in for that here.
const cameraButtons = () =>
  app.root.findAll(
    node =>
      node.props.title === 'Count reps with camera' &&
      typeof node.props.onPress === 'function',
  );
const returnFromCamera = async (cameraReps: number) => {
  mockParams = { ...mockParams, cameraReps };
  await act(async () => { app.update(<TrainingScreen />); });
};

test('a set opens Camera, the returned count fills it, and the reps survive Finish and a restart', async () => {
  const lower = getStore().getWorkout('tpl-lower')!;
  await click(lower.title);
  const before = getActiveTraining()!;
  const exercise = before.training.exercises[0];
  await enter('Set 1 weight in kg', '20');

  expect(cameraButtons()).toHaveLength(exercise.sets.length);
  await act(async () => { cameraButtons()[0].props.onPress(); });
  const targetReps = cameraTargetReps(exercise.targetReps);
  expect(mockNav.navigate).toHaveBeenCalledWith('Camera', {
    exerciseId: exercise.exerciseId,
    ...(targetReps ? { targetReps } : {}),
  });

  await returnFromCamera(12);
  expect(mockNav.setParams).toHaveBeenCalledWith({ cameraReps: undefined });
  const after = getActiveTraining()!;
  // Same snapshot: same workout, same history ID, kg kept, set waits for the user.
  expect(after.id).toBe(before.id);
  expect(after.workoutId).toBe(lower.id);
  expect(after.training.exercises[0].sets[0]).toEqual({ kg: 20, reps: 12, done: false });
  const repsInput = app.root.findAll(
    node => node.props.accessibilityLabel === 'Set 1 repetitions' && typeof node.props.onChangeText === 'function',
  )[0];
  expect(repsInput.props.value).toBe('12');

  await click('Complete set');
  await click('End workout');
  await click('End & save');
  await hydrate(persistence); // a restart reads history back from the device
  expect(getHistory()).toHaveLength(1);
  expect(getHistory()[0].sets).toEqual([{ exerciseId: exercise.exerciseId, kg: 20, reps: 12 }]);
  expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', { history: getHistory()[0].id, fromWorkout: true });
});

test('a later set gets its own count, and a zero count leaves manual entry working', async () => {
  await click(getStore().getWorkout('tpl-lower')!.title);
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  // Done sets lose the camera button; the first remaining one is set 2.
  await act(async () => { cameraButtons()[0].props.onPress(); });
  await returnFromCamera(0);
  expect(app.root.findAll(node => node.props.children === 'The camera did not count any reps. Enter them by hand.')).not.toHaveLength(0);
  expect(getActiveTraining()!.training.exercises[0].sets[1]).toEqual({ kg: null, reps: null, done: false });

  mockParams = undefined;
  await act(async () => { app.update(<TrainingScreen />); });
  await act(async () => { cameraButtons()[0].props.onPress(); });
  await returnFromCamera(7);
  expect(getActiveTraining()!.training.exercises[0].sets[1]).toEqual({ kg: null, reps: 7, done: false });
  await enter('Set 2 weight in kg', '5');
  expect(getActiveTraining()!.training.exercises[0].sets[1]).toEqual({ kg: 5, reps: 7, done: false });
  expect(getActiveTraining()!.training.exercises[0].sets[0]).toEqual({ kg: 0, reps: 10, done: true });
});

test('timed sets do not offer the camera', async () => {
  await click('A fresh-air walk');
  expect(cameraButtons()).toHaveLength(0);
});

test('exercises the camera cannot count do not offer it, and manual entry still works', async () => {
  const upper = getStore().getWorkout('tpl-upper')!;
  expect(upper.items[0].exerciseId).toBe('bench-press');
  await click(upper.title);
  expect(cameraButtons()).toHaveLength(0);
  await enter('Set 1 weight in kg', '30');
  await enter('Set 1 repetitions', '8');
  await click('Complete set');
  expect(getActiveTraining()!.training.exercises[0].sets[0]).toEqual({ kg: 30, reps: 8, done: true });
});

test('paused workouts keep the camera button disabled', async () => {
  await click(getStore().getWorkout('tpl-lower')!.title);
  await click('Pause');
  expect(cameraButtons().every(node => node.props.disabled === true)).toBe(true);
});

test('opening Workout with a chosen workout starts it straight away', async () => {
  await reopenTraining({ workout: 'tpl-lower' });
  expect(getActiveTraining()?.workoutId).toBe('tpl-lower');
  expect(button('Start selected workout')).toBeUndefined();
  expect(button('Complete set')).toBeDefined();
});

test('opening Workout with a quick single exercise starts it with catalog defaults', async () => {
  await reopenTraining({ exercise: 'goblet-squat' });
  const active = getActiveTraining();
  expect(active?.workoutId).toBe('quick:goblet-squat');
  expect(active?.title).toBe('Goblet Squat');
  expect(active?.training.exercises).toHaveLength(1);
  expect(active?.training.exercises[0].exerciseId).toBe('goblet-squat');
  expect(active?.training.exercises[0].sets).toHaveLength(3);
  expect(button('Complete set')).toBeDefined();
});

test('the exercise timer keeps running across sets and restarts on Next exercise while total keeps running', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await act(async () => { jest.advanceTimersByTime(90000); });
  const text = () => JSON.stringify(app.toJSON());
  expect(text()).toContain('This exercise 1:30');
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  await act(async () => { jest.advanceTimersByTime(20000); });
  expect(text()).toContain('This exercise 1:50');
  expect(text()).toContain('Total 1:50');
  // Completing a set starts the rest countdown; the exercise timer keeps running through it.
  expect(button('Skip rest')).toBeDefined();
  await click('Done exercise');
  await act(async () => { jest.advanceTimersByTime(15000); });
  expect(text()).toContain('This exercise 0:15');
  expect(text()).toContain('Total 2:05');
});

test('bad characters never reach a set field, and an invalid value clears on leaving it', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  const field = (label: string) =>
    app.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function')[0];
  await enter('Set 1 weight in kg', '-1,5kg');
  expect(field('Set 1 weight in kg').props.value).toBe('1.5');
  await enter('Set 1 repetitions', '-0');
  expect(field('Set 1 repetitions').props.value).toBe('0');
  await act(async () => { field('Set 1 repetitions').props.onEndEditing(); });
  expect(field('Set 1 repetitions').props.value).toBe('');
  expect(field('Set 1 weight in kg').props.value).toBe('1.5');
  expect(getActiveTraining()?.training.exercises[0].sets[0]).toEqual({ kg: 1.5, reps: null, done: false });
});


test.each(['biceps-curl','lateral-raise','push-up','glute-bridge'])('camera rep hand-off for %s survives durable Finish', async exerciseId => {
  const store=getStore();
  const workout=store.createWorkout({title:`Camera ${exerciseId}`,items:[{exerciseId,sets:1,reps:"8",rest:0}]})!;
  await reopenTraining({workout:workout.id});
  expect(cameraButtons()).toHaveLength(1);
  await act(async()=>cameraButtons()[0].props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('Camera',{exerciseId,targetReps:8});
  await returnFromCamera(8);
  await enter('Set 1 weight in kg','0');
  await click('Complete set');
  await click('Done workout');
  await hydrate(persistence);
  expect(getHistory()[0].sets).toEqual([{exerciseId,kg:0,reps:8}]);
});

test('shows Done exercise and End workout dialog before the last exercise, and Done workout on the last exercise', async () => {
  const upper = getStore().getWorkout('tpl-upper')!;
  await click(upper.title);
  expect(button('Done exercise')).toBeDefined();
  expect(button('End workout')).toBeDefined();
  expect(button('Done workout')).toBeUndefined();
  expect(button('Stop — I feel pain')).toBeUndefined();

  await click('End workout');
  const dialogText = JSON.stringify(app.toJSON());
  expect(dialogText).toContain('Ready to finish up?');
  expect(dialogText).toContain('We’ll save the sets you’ve completed so far.');
  expect(button('End & save')).toBeDefined();
  expect(button('Stop — I feel pain')).toBeDefined();
  await click('Keep going');
  expect(button('End & save')).toBeUndefined();
  expect(getHistory()).toHaveLength(0);

  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');

  for (let i = 0; i < upper.items.length - 1; i++) {
    await click('Done exercise');
  }
  expect(button('Done workout')).toBeDefined();
  expect(button('Done exercise')).toBeUndefined();
  // The top bar's close (End workout) stays available on the last exercise too.
  expect(button('End workout')).toBeDefined();
  expect(button('Stop — I feel pain')).toBeUndefined();

  await click('Done workout');
  expect(getHistory()).toHaveLength(1);
  expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', {
    history: getHistory()[0].id,
    fromWorkout: true,
  });
});

// Typed-but-not-completed sets are never saved, so leaving them behind needs an explicit choice.
const pressTestId = async (testID: string) => {
  const target = app.root.findAll(n => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
  expect(target).toBeDefined();
  await act(async () => { await target.props.onPress(); });
};
const unfinishedDialogOpen = () =>
  app.root.findAll(n => n.props.testID === 'unfinished-confirm').length > 0 &&
  JSON.stringify(app.toJSON()).includes('UNFINISHED SETS');

test('Done workout with typed but uncompleted sets asks first and loses nothing on Go back', async () => {
  await reopenTraining({ exercise: 'goblet-squat' });
  await enter('Set 1 weight in kg', '12');
  await enter('Set 1 repetitions', '10');
  await click('Done workout');
  expect(unfinishedDialogOpen()).toBe(true);
  expect(JSON.stringify(app.toJSON())).toContain('1 set is not completed');
  expect(JSON.stringify(app.toJSON())).toContain('did not tap ✓ to complete the set, so it will not be saved');
  expect(getHistory()).toHaveLength(0);

  await pressTestId('unfinished-cancel');
  expect(unfinishedDialogOpen()).toBe(false);
  expect(getActiveTraining()?.training.exercises[0].sets[0]).toEqual({ kg: 12, reps: 10, done: false });

  await click('Complete set');
  await click('Done workout');
  expect(unfinishedDialogOpen()).toBe(false);
  expect(getHistory()[0].sets).toEqual([{ exerciseId: 'goblet-squat', kg: 12, reps: 10 }]);
});

test('Finish without them saves only completed sets', async () => {
  await reopenTraining({ exercise: 'goblet-squat' });
  await enter('Set 1 weight in kg', '12');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  await enter('Set 2 repetitions', '9');
  await click('Done workout');
  await pressTestId('unfinished-confirm');
  expect(getHistory()[0].sets).toEqual([{ exerciseId: 'goblet-squat', kg: 12, reps: 10 }]);
  expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', { history: getHistory()[0].id, fromWorkout: true });
});

test('Done exercise and End & save ask about typed sets; pain stop never asks', async () => {
  const upper = getStore().getWorkout('tpl-upper')!;
  await click(upper.title);
  await enter('Set 1 repetitions', '10');
  await click('Done exercise');
  expect(unfinishedDialogOpen()).toBe(true);
  expect(getActiveTraining()?.training.exerciseIndex).toBe(0);
  await pressTestId('unfinished-confirm');
  expect(getActiveTraining()?.training.exerciseIndex).toBe(1);

  await click('End workout');
  await click('End & save');
  expect(unfinishedDialogOpen()).toBe(true);
  await pressTestId('unfinished-cancel');
  expect(getHistory()).toHaveLength(0);

  await click('End workout');
  await click('Stop — I feel pain');
  expect(unfinishedDialogOpen()).toBe(false);
  expect(getHistory()[0].stoppedByPain).toBe(true);
});

test('empty sets move on without a question', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await click('Done exercise');
  expect(unfinishedDialogOpen()).toBe(false);
  expect(getActiveTraining()?.training.exerciseIndex).toBe(1);
});

// Camera practice (Home → Camera → Check in) saves kg 0, or a duration when no rep was
// counted, because the camera cannot see the load. "Use last time" must keep using the
// last real workout for that exercise.
const cameraPractice = (sets: any[], completedAt: string) => saveHistory({
  id: `hs-cam-${completedAt}`,
  sessionId: null,
  workoutId: 'camera:goblet-squat',
  workoutTitle: 'Squat (Camera)',
  date: completedAt.slice(0, 10),
  durationSec: 60,
  stoppedByPain: false,
  sets,
  completedAt,
});
const realGobletWorkout = async () => {
  await reopenTraining({ exercise: 'goblet-squat' });
  await enter('Set 1 weight in kg', '12');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  await click('Done workout');
};

test.each([
  ['counted reps', [{ exerciseId: 'goblet-squat', kg: 0, reps: 15 }]],
  ['no reps counted', [{ exerciseId: 'goblet-squat', durationSec: 40 }]],
])('Use last time ignores a later camera practice (%s)', async (_label, sets) => {
  await realGobletWorkout();
  expect(getHistory()).toHaveLength(1);
  jest.setSystemTime(new Date('2026-11-19T05:00:00Z'));
  await act(async () => { await cameraPractice(sets, '2026-11-19T05:00:00.000Z'); });
  await reopenTraining({ exercise: 'goblet-squat' });
  await click('Use last time');
  expect(getActiveTraining()?.training.exercises[0].sets[0]).toEqual({ kg: 12, reps: 10, done: false });
});

// A walk targets "5 min". Typing "5" means 5 seconds; the field must show that once the user
// leaves it, instead of keeping "5" on screen until the Recap says 0:05.
test('a duration typed as plain seconds shows as m:ss after leaving the field', async () => {
  await click('A fresh-air walk');
  const field = () =>
    app.root.findAll(n => n.props.accessibilityLabel === 'Set 1 duration' && typeof n.props.onChangeText === 'function')[0];
  await enter('Set 1 duration', '5');
  await act(async () => { field().props.onEndEditing(); });
  expect(field().props.value).toBe('0:05');
  expect(getActiveTraining()?.training.exercises[0].sets[0]).toEqual({ durationSec: 5, done: false });
  await enter('Set 1 duration', '300');
  await act(async () => { field().props.onEndEditing(); });
  expect(field().props.value).toBe('5:00');
});

describe('workout redesign', () => {
  const text = () => JSON.stringify(app.toJSON());
  const completeFirstSet = async () => {
    await enter('Set 1 weight in kg', '20');
    await enter('Set 1 repetitions', '10');
    await click('Complete set');
  };

  test('rest counts down after a set, +15 s adds time, Skip rest ends it', async () => {
    const upper = getStore().getWorkout('tpl-upper')!;
    await click(upper.title);
    const restSec = getActiveTraining()!.training.exercises[0].restSec;
    await completeFirstSet();
    expect(text()).toContain('Rest before set 2');
    await act(async () => { jest.advanceTimersByTime(10000); });
    const left = () => getActiveTraining() && app.root.findAll(n => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Rest ') && n.props.accessibilityLabel.endsWith(' left'))[0]?.props.accessibilityLabel;
    const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    expect(left()).toBe(`Rest ${mmss(restSec - 10)} left`);
    await click('+15 s');
    expect(left()).toBe(`Rest ${mmss(restSec + 5)} left`);
    await click('Skip rest');
    expect(button('Skip rest')).toBeUndefined();
    expect(getActiveTraining()!.training.phase).toBe('working');
  });

  test('I feel pain in the footer stops the workout in one tap and saves it as stopped by pain', async () => {
    await click(getStore().getWorkout('tpl-upper')!.title);
    await completeFirstSet();
    await click('I feel pain');
    expect(getHistory()).toHaveLength(1);
    expect(getHistory()[0].stoppedByPain).toBe(true);
    expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', { history: getHistory()[0].id, fromWorkout: true });
  });

  test('Discard lives in the End workout dialog and still asks first', async () => {
    await click(getStore().getWorkout('tpl-upper')!.title);
    expect(button('Discard workout')).toBeUndefined();
    await click('End workout');
    await click('Discard workout');
    expect(app.root.findAll(n => n.props.testID === 'discard-confirm').length).toBeGreaterThan(0);
    expect(getActiveTraining()).not.toBeNull();
  });

  test('the exercise card shows progress, the muscles it works, and last time per set', async () => {
    const upper = getStore().getWorkout('tpl-upper')!;
    await click(upper.title);
    expect(text()).toContain(`EXERCISE 1 OF ${upper.items.length}`);
    expect(text()).toContain('Chest');
    expect(text()).toContain('LAST TIME');
    await completeFirstSet();
    expect(text()).toMatch(/1 of \d+ · 1 set done/);
  });
});

test('a bodyweight set completes with reps only and is saved as 0 kg', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await enter('Set 1 repetitions', '12');
  expect(button('Complete set').props.disabled).not.toBe(true);
  await click('Complete set');
  expect(getActiveTraining()!.training.exercises[0].sets[0]).toEqual({ kg: 0, reps: 12, done: true });
  await click('End workout');
  await click('End & save');
  expect(getHistory()[0].sets[0]).toEqual({ exerciseId: getStore().getWorkout('tpl-upper')!.items[0].exerciseId, kg: 0, reps: 12 });
});

test('after a camera count the set can be completed without typing a weight', async () => {
  await click(getStore().getWorkout('tpl-lower')!.title);
  await act(async () => { cameraButtons()[0].props.onPress(); });
  await returnFromCamera(9);
  expect(getActiveTraining()!.training.exercises[0].sets[0]).toEqual({ kg: null, reps: 9, done: false });
  await click('Complete set');
  expect(getActiveTraining()!.training.exercises[0].sets[0]).toEqual({ kg: 0, reps: 9, done: true });
});

test('Add set starts from the values of the set above it, not completed', async () => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  await enter('Set 1 weight in kg', '20');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  const before = getActiveTraining()!.training.exercises[0].sets.length;
  await click('Add set');
  const sets = getActiveTraining()!.training.exercises[0].sets;
  expect(sets).toHaveLength(before + 1);
  // Sets 2 and 3 are still empty; the new set copies set 1, the latest one with numbers.
  expect(sets[sets.length - 1]).toEqual({ kg: 20, reps: 10, done: false });
});

test('the exercise card speaks plain English: "3 sets of 8–12 reps", everyday muscle names', async () => {
  await click(getStore().getWorkout('tpl-lower')!.title);
  const t = JSON.stringify(app.toJSON());
  expect(t).toMatch(/\d+ sets? of [^"]+ reps/);
  expect(t).toContain('s rest between sets');
  expect(t).not.toMatch(/\d+ × \d/);
  expect(t).not.toContain('Quads');
  expect(t).toContain('Front thighs');
});

// Background time counts on purpose, so a workout left running is caught by asking, not by guessing.
const awayDialogOpen = () => JSON.stringify(app.toJSON()).includes('Still working out?');
const NO_ACTIVITY_START = Date.parse('2026-11-19T03:02:00Z');
/** Starts tpl-upper at 03:00, completes a set at 03:02, then reopens Workout `hours` later. */
const leaveRunning = async (hours: number, pause = false) => {
  await click(getStore().getWorkout('tpl-upper')!.title);
  jest.setSystemTime(NO_ACTIVITY_START);
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  if (pause) await click('Pause');
  const left = getActiveTraining()!;
  await act(async () => app.unmount());
  await hydrate(persistence);
  jest.setSystemTime(NO_ACTIVITY_START + hours * 3600000);
  await act(async () => { app = Renderer.create(<TrainingScreen />); });
  return left;
};

test('a workout left running for hours asks on reopen, and Don’t count it removes that time', async () => {
  const left = await leaveRunning(3);
  expect(left.elapsedMs).toBe(120000);
  expect(awayDialogOpen()).toBe(true);
  expect(JSON.stringify(app.toJSON())).toContain('3 h 00 min');
  expect(JSON.stringify(app.toJSON())).toContain('Total 3:02:00'); // hours, not "182:00"
  await pressTestId('away-skip');
  expect(awayDialogOpen()).toBe(false);
  expect(getActiveTraining()?.elapsedMs).toBe(120000);
  expect(getActiveTraining()?.training.exercises[0].sets[0].done).toBe(true);
  expect(JSON.stringify(app.toJSON())).toContain('Total 2:00');
  await hydrate(persistence);
  expect(getActiveTraining()?.elapsedMs).toBe(120000);
});

test('Count it keeps the time away in the workout', async () => {
  await leaveRunning(3);
  await pressTestId('away-count');
  expect(awayDialogOpen()).toBe(false);
  await click('Pause');
  expect(getActiveTraining()?.elapsedMs).toBe(120000 + 3 * 3600000);
});

test('a paused workout or a short gap does not ask', async () => {
  await leaveRunning(3, true);
  expect(awayDialogOpen()).toBe(false);
  await act(async () => app.unmount());
  await act(async () => { app = Renderer.create(<TrainingScreen />); });
  await click('Resume');
  jest.setSystemTime(Date.now() + 29 * 60000);
  await reopenTraining();
  expect(awayDialogOpen()).toBe(false);
});

test('coming back to the app after 30 minutes or more asks; a shorter break does not', async () => {
  let onChange: (state: string) => void = () => {};
  // Only the next subscription (this screen's) is captured; later ones get the normal mock back.
  // mockRestore would wipe the default AppState mock for every test after this one.
  jest.spyOn(AppState, 'addEventListener').mockImplementationOnce(((_: string, cb: (state: string) => void) => {
    onChange = cb;
    return { remove: jest.fn() };
  }) as any);
  await reopenTraining({ workout: 'tpl-upper' }); // starts at 03:00
  await act(async () => onChange('background'));
  jest.setSystemTime(new Date('2026-11-19T03:10:00Z'));
  await act(async () => onChange('active'));
  expect(awayDialogOpen()).toBe(false);
  await act(async () => onChange('background'));
  jest.setSystemTime(new Date('2026-11-19T03:55:00Z'));
  await act(async () => onChange('active'));
  expect(awayDialogOpen()).toBe(true);
  expect(JSON.stringify(app.toJSON())).toContain('45 min');
  await pressTestId('away-skip');
  expect(getActiveTraining()?.elapsedMs).toBe(10 * 60000);
});

test('a workout whose planned session was removed says so before opening Check-in', async () => {
  const planned = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-19', time: null });
  if (!planned.ok) throw new Error('setup');
  await reopenTraining({ session: planned.session.id });
  await enter('Set 1 weight in kg', '0');
  await enter('Set 1 repetitions', '10');
  await click('Complete set');
  getStore().removeSession(planned.session.id);
  await click('End workout');
  await click('End & save');
  expect(getHistory()).toHaveLength(1);
  expect(JSON.stringify(app.toJSON())).toContain('The calendar session no longer exists');
  expect(mockNav.replace).not.toHaveBeenCalled();
  await click('Continue');
  expect(mockNav.replace).toHaveBeenCalledWith('CheckIn', { history: getHistory()[0].id, fromWorkout: true });
});

// QA 2026-12-15: with knees on the avoid list, Plan warned about this workout but the start list did not.
test('the start list warns before a workout that loads an area to avoid', async () => {
  const lower = getStore().listWorkouts().find(w => w.title === 'Lower-body foundations')!;
  const upper = getStore().listWorkouts().find(w => w.title === 'Upper Body')!;
  expect(app.root.findAllByProps({ testID: `start-caution-${lower.id}` })).toHaveLength(0);

  await act(async () => { saveProfilePreferences({ avoidRegions: ['knees'] }); });
  await reopenTraining();
  expect(app.root.findAllByProps({ testID: `start-caution-${lower.id}` }).length).toBeGreaterThan(0);
  expect(app.root.findAllByProps({ testID: `start-caution-${upper.id}` })).toHaveLength(0);

  const tapDialog = async (testID: string) => act(async () => {
    await app.root.findAll(n => n.props.testID === testID && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  await click(lower.title);
  expect(getActiveTraining()).toBeNull();
  await tapDialog('start-caution-cancel');
  expect(getActiveTraining()).toBeNull();

  await click(lower.title);
  await tapDialog('start-caution-confirm');
  expect(getActiveTraining()?.workoutId).toBe(lower.id);
});

test('opening the workout that is already running for today’s plan resumes it without a question', async () => {
  const planned = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-19', time: null });
  if (!planned.ok) throw new Error('setup');
  await reopenTraining({ workout: 'tpl-upper' });
  const started = getActiveTraining()!;
  expect(started.sessionId).toBe(planned.session.id);
  await reopenTraining({ workout: 'tpl-upper' });
  expect(JSON.stringify(app.toJSON())).not.toContain('A workout is in progress');
  expect(getActiveTraining()!.id).toBe(started.id);
});

test('a planned session that now loads an area to avoid asks once before it starts', async () => {
  const planned = getStore().addSession({ workoutId: 'tpl-upper', date: '2026-11-19', time: null });
  if (!planned.ok) throw new Error('setup');
  await saveProfilePreferences({ avoidRegions: ['shoulders'] });
  const press = async (id: string) => {
    const target = app.root.findAll(n => n.props.testID === id && typeof n.props.onPress === 'function')[0];
    await act(async () => { target.props.onPress(); });
  };
  await reopenTraining({ session: planned.session.id });
  expect(getActiveTraining()).toBeNull();
  expect(JSON.stringify(app.toJSON())).toContain('Heads up for your body');
  await press('start-caution-cancel');
  expect(getActiveTraining()).toBeNull();
  await click('Start selected workout');
  await press('start-caution-confirm');
  expect(getActiveTraining()!.sessionId).toBe(planned.session.id);
});

test('an unfinished workout that cannot be read can be removed, then a new one starts', async () => {
  disk.set(KEYS.activeTraining, JSON.stringify({ v: 1, data: { v: 1, id: 'hs-broken' } }));
  await hydrate(persistence);
  await reopenTraining();
  expect(button(getStore().getWorkout('tpl-upper')!.title).props.disabled).toBe(true);
  await click('Remove unfinished workout');
  await act(async () => {
    app.root.findAll(n => n.props.testID === 'discard-confirm' && typeof n.props.onPress === 'function')[0].props.onPress();
  });
  expect(getActiveTraining()).toBeNull();
  await click(getStore().getWorkout('tpl-upper')!.title);
  expect(getActiveTraining()).not.toBeNull();
});
