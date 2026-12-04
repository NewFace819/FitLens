import React from 'react';
import Renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import CheckInScreen from '../src/screens/check-in';
import {hydrate, KEYS, type Persistence} from '../src/shared/storage';
import {saveHistory, getReview} from '../src/modules/history/history';
import {getCheckInContext} from '../src/modules/checkin/checkin';
import {actOnSession} from '../src/modules/training/session-model';
import {beginWorkout, completeWorkout} from '../src/modules/training/training-service';
import {REGION_LABELS} from '../src/shared/constants';
import {getProfile, saveProfilePreferences} from '../src/modules/profile/profile';

const mockReplace = jest.fn();
let mockFromWorkout = false;
let mockHistoryId = 'hs-checkin';

jest.mock('../src/navigation', () => ({
  useAppNavigation: () => ({navigate: jest.fn(), replace: mockReplace}),
  useAppRoute: () => ({params: {history:mockHistoryId, fromWorkout:mockFromWorkout}}),
  goHome: jest.fn(), goBackOrHome: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({usePreventRemove: jest.fn()}));
jest.mock('../src/ui/components', () => {
  const {View,Text,Pressable}=require('react-native');
  return {
    Screen: ({children,footer}:any)=><View>{children}{footer}</View>,
    Button: ({title,...props}:any)=><Pressable {...props}><Text>{title}</Text></Pressable>,
    IconButton: ({children,...props}:any)=><Pressable {...props}>{children}</Pressable>,
    Chip: ({label,...props}:any)=><Pressable {...props}><Text>{label}</Text></Pressable>,
    Divider: ()=><View />,
    Mascot: ()=><View />,
    Sheet: ({visible,title,children}:any)=>visible?<View><Text>{title}</Text>{children}</View>:null,
  };
});
let app:ReactTestRenderer;
let persistence:Persistence;
beforeEach(async()=>{
  mockHistoryId = 'hs-checkin';
  const disk=new Map<string,string>();
  persistence={loadAll:async()=>[...disk],save:async(k,v)=>{disk.set(k,v);},remove:async()=>{}};
  await hydrate(persistence);
  await saveHistory({id:'hs-checkin',workoutId:'tpl-upper',sessionId:null,date:'2026-11-19',durationSec:30,stoppedByPain:false,sets:[{exerciseId:'push-up',kg:0,reps:8}],completedAt:'2026-11-19T03:00:00.000Z'});
  await act(async()=>{app=Renderer.create(<CheckInScreen />);});
});
afterEach(async()=>{await act(async()=>app.unmount());});
const saveButton=()=>app.root.findAll(n=>n.props.title==='Finish check-in'&&typeof n.props.onPress==='function')[0];
const success=()=>JSON.stringify(app.toJSON()).includes('A moment well spent.');

test('success sheet opens only after the device acknowledges the review',async()=>{
  let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});const save=persistence.save;
  persistence.save=async(k,v)=>{if(k===KEYS.reviews)await gate;await save(k,v);};
  await act(async()=>{saveButton().props.onPress();});
  expect(success()).toBe(false);expect(getReview('hs-checkin')).toBeNull();
  const saving=app.root.findAll(n=>n.props.title==='Saving…'&&typeof n.props.onPress==='function')[0];
  expect(saving.props.disabled).toBe(true);
  await act(async()=>{release();});
  expect(success()).toBe(true);expect(getReview('hs-checkin')).not.toBeNull();
});

test('failed save shows retryable error and never opens the success sheet',async()=>{
  const save=persistence.save;
  persistence.save=async(k,v)=>{if(k===KEYS.reviews)throw Error('full');await save(k,v);};
  await act(async()=>{await saveButton().props.onPress();});
  expect(success()).toBe(false);expect(getReview('hs-checkin')).toBeNull();
  expect(JSON.stringify(app.toJSON())).toContain('Couldn’t save your check-in. Please try again.');
  persistence.save=save;
  await act(async()=>{await saveButton().props.onPress();});
  expect(success()).toBe(true);
});

test('a check-in opened by Workout links to the recap of the saved session', async () => {
  mockFromWorkout = true;
  try {
    await act(async () => { app.update(<CheckInScreen />); });
    await act(async () => { await saveButton().props.onPress(); });
    expect(getReview('hs-checkin')).not.toBeNull();

    const recap = app.root.findAll(
      node => node.props.title === 'View recap' && typeof node.props.onPress === 'function',
    )[0];
    await act(async () => { recap.props.onPress(); });
    expect(mockReplace).toHaveBeenCalledWith('Recap', { history: 'hs-checkin' });
  } finally {
    mockFromWorkout = false;
  }
});

test('a pain stop offers the unfinished exercise for body notes without counting it as performed', async () => {
  const now = Date.parse('2026-11-19T03:00:00.000Z');
  let workout = await beginWorkout({ workout: 'tpl-upper' }, 0, now);
  workout = actOnSession(workout, { type: 'editSet', setIndex: 0, kg: 10, reps: 8 }, now + 1000);
  workout = actOnSession(workout, { type: 'completeSet', setIndex: 0 }, now + 2000);
  workout = actOnSession(workout, { type: 'nextExercise' }, now + 3000);
  const performedId = workout.training.exercises[0].exerciseId;
  const stoppedId = workout.training.exercises[1].exerciseId;
  const stopped = actOnSession(workout, { type: 'stopByPain' }, now + 4000);
  await completeWorkout(stopped);
  await hydrate(persistence);

  const ctx = getCheckInContext(stopped.id)!;
  expect(ctx.entry.stoppedExerciseId).toBe(stoppedId);
  expect(ctx.setCount).toBe(1);
  expect(ctx.exercises.map(exercise => exercise.id)).toEqual([performedId]);
  expect(ctx.discomfortExercises.map(exercise => exercise.id)).toEqual([performedId, stoppedId]);

  mockHistoryId = stopped.id;
  await act(async () => { app.update(<CheckInScreen />); });
  const chip = (label: string) => app.root.findAllByProps({ label })[0];
  // After a pain stop the area chips are already open ("Where does it hurt?").
  await act(async () => { chip(REGION_LABELS.shoulders).props.onPress(); });
  await act(async () => { chip('Pain').props.onPress(); });
  const stoppedExercise = chip(ctx.discomfortExercises[1].name);
  expect(stoppedExercise.props.selected).toBe(false);
  await act(async () => { stoppedExercise.props.onPress(); });
  await act(async () => { await saveButton().props.onPress(); });
  expect(getReview(stopped.id)?.discomfort).toEqual([
    { region: 'shoulders', sensations: ['pain'], exerciseId: stoppedId },
  ]);
});

test('a pain stop makes the mascot concerned even when the check-in is skipped', async () => {
  const { getMascotMood, setMascotMood } = require('../src/modules/mascot/mascot');
  await act(async () => app.unmount());
  await saveHistory({id:'hs-pain-skip',workoutId:'tpl-upper',sessionId:null,date:'2026-11-20',durationSec:30,stoppedByPain:true,sets:[{exerciseId:'push-up',kg:0,reps:4}],completedAt:'2026-11-20T03:00:00.000Z'});
  setMascotMood('happy');
  mockHistoryId = 'hs-pain-skip';
  await act(async () => { app = Renderer.create(<CheckInScreen />); });
  expect(getMascotMood()).toBe('concerned');
  // Leaving without saving (Skip / Back) keeps it.
  await act(async () => app.unmount());
  expect(getMascotMood()).toBe('concerned');
  mockHistoryId = 'hs-checkin';
  await act(async () => { app = Renderer.create(<CheckInScreen />); });
});

// QA 2026-12-02: the same workout read "302 min" and "1 sets" here but "5 h 01 min" in Recap.
test('the session stats use the Recap duration format and a singular "set"', async () => {
  await act(async () => app.unmount());
  await saveHistory({id:'hs-long',workoutId:'tpl-upper',sessionId:null,date:'2026-11-21',durationSec:18100,stoppedByPain:false,sets:[{exerciseId:'push-up',kg:0,reps:8}],completedAt:'2026-11-21T08:00:00.000Z'});
  mockHistoryId = 'hs-long';
  await act(async () => { app = Renderer.create(<CheckInScreen />); });
  const json = JSON.stringify(app.toJSON());
  expect(json).toContain('"5 h 01 min"');
  expect(json).not.toContain('"302"');
  expect(json).toContain('"set"');
  expect(json).not.toContain('"sets"');
  await act(async () => app.unmount());
  mockHistoryId = 'hs-checkin';
  await act(async () => { app = Renderer.create(<CheckInScreen />); });
});

test('reporting pain in check-in syncs to profile.avoidRegions and shows Profile notice', async () => {
  expect(getProfile().avoidRegions).toEqual([]);
  const bodyPrompt = app.root.findAll(node =>
    typeof node.props.onPress === 'function' &&
    node.findAllByProps({ children: 'Anything feeling uncomfortable?' }).length > 0,
  )[0];
  const chip = (label: string) => app.root.findAllByProps({ label })[0];
  await act(async () => { bodyPrompt.props.onPress(); });
  await act(async () => { chip(REGION_LABELS.knees).props.onPress(); });
  await act(async () => { chip('Pain').props.onPress(); });
  await act(async () => { await saveButton().props.onPress(); });

  expect(getProfile().avoidRegions).toEqual(['knees']);
  expect(JSON.stringify(app.toJSON())).toContain(
    'Added knees to your areas to avoid — you can turn this off in Profile when you feel better.',
  );

  // User turns it off in Profile when they feel better.
  await saveProfilePreferences({ avoidRegions: [] });
  expect(getProfile().avoidRegions).toEqual([]);
});

test('Share to Facebook renders card payload through FitLensCheckInPhoto native module', async () => {
  const { NativeModules } = require('react-native');
  const shareMock = jest.fn(async () => 'facebook');
  NativeModules.FitLensCheckInPhoto = {
    takePhoto: jest.fn(),
    pickPhoto: jest.fn(),
    deletePhoto: jest.fn(),
    shareCheckInCard: shareMock,
  };
  try {
    await act(async () => { await saveButton().props.onPress(); });
    const shareBtn = app.root.findAll(
      (node) => node.props.title === 'Share to Facebook' && typeof node.props.onPress === 'function',
    )[0];
    expect(shareBtn).toBeDefined();
    await act(async () => { await shareBtn.props.onPress(); });
    expect(shareMock).toHaveBeenCalledWith(
      expect.objectContaining({
        setCount: 1,
        exerciseCount: 1,
        durationMin: 1,
        headline: 'A little stronger.',
        photoUri: null,
      }),
    );
  } finally {
    delete NativeModules.FitLensCheckInPhoto;
  }
});

test('editing an existing check-in offers Delete check-in and removes the review', async () => {
  await act(async () => { await saveButton().props.onPress(); });
  expect(getReview('hs-checkin')).not.toBeNull();

  // Reopen CheckInScreen with the existing review
  await act(async () => app.unmount());
  await act(async () => { app = Renderer.create(<CheckInScreen />); });

  const deleteBtn = app.root.findAll(
    (node) => node.props.title === 'Delete check-in' && typeof node.props.onPress === 'function',
  )[0];
  expect(deleteBtn).toBeDefined();
  await act(async () => { deleteBtn.props.onPress(); });
  await act(async () => {
    await app.root.findByProps({ testID: 'checkin-delete-confirm' }).props.onPress();
  });
  expect(getReview('hs-checkin')).toBeNull();
});

test('the saved check-in always offers Done, which leads back to Home', async () => {
  const nav = require('../src/navigation');
  for (const fromWorkout of [true, false]) {
    nav.goHome.mockClear();
    mockFromWorkout = fromWorkout;
    try {
      await act(async () => { app.update(<CheckInScreen />); });
      // The second round edits the check-in saved in the first, so its button says Update.
      const save = app.root.findAll(n => (n.props.title === 'Finish check-in' || n.props.title === 'Update check-in') && typeof n.props.onPress === 'function')[0];
      await act(async () => { await save.props.onPress(); });
      const done = app.root.findAll(n => n.props.title === 'Done' && typeof n.props.onPress === 'function')[0];
      expect(done).toBeDefined();
      await act(async () => { done.props.onPress(); });
      expect(nav.goHome).toHaveBeenCalledTimes(1);
    } finally {
      mockFromWorkout = false;
    }
  }
});

describe('after a pain stop', () => {
  const openPainCheckIn = async () => {
    await act(async () => app.unmount());
    await saveHistory({id:'hs-pain-first',workoutId:'tpl-upper',sessionId:null,date:'2026-11-21',durationSec:30,stoppedByPain:true,sets:[{exerciseId:'push-up',kg:0,reps:4}],completedAt:'2026-11-21T03:00:00.000Z'});
    mockHistoryId = 'hs-pain-first';
    await act(async () => { app = Renderer.create(<CheckInScreen />); });
  };
  afterEach(async () => {
    mockHistoryId = 'hs-checkin';
  });
  const text = () => JSON.stringify(app.toJSON());

  test('asks where it hurts first, with the area chips open and the care advice shown', async () => {
    await openPainCheckIn();
    const t = text();
    expect(t).toContain('Where does it hurt?');
    expect(t).toContain('Listen to your body.');
    // The question comes before the effort slider and the session stats.
    expect(t.indexOf('Where does it hurt?')).toBeLessThan(t.indexOf('How did it feel?'));
    expect(t.indexOf('Where does it hurt?')).toBeLessThan(t.indexOf('Time for you'));
    expect(app.root.findAllByProps({ label: REGION_LABELS.knees }).length).toBeGreaterThan(0);
  });

  test('Skip without an area explains what is lost and offers to add it', async () => {
    await openPainCheckIn();
    const skip = app.root.findAll(n => typeof n.props.onPress === 'function' && n.findAllByProps({ children: 'Skip' }).length > 0)[0];
    await act(async () => { skip.props.onPress(); });
    expect(text()).toContain('Skip without saying where it hurt?');
    const add = app.root.findAll(n => n.props.title === 'Add where it hurt' && typeof n.props.onPress === 'function')[0];
    expect(add).toBeDefined();
    await act(async () => { add.props.onPress(); });
    expect(text()).not.toContain('Skip without saying where it hurt?');
  });

  test('a normal check-in keeps the body question in its usual place', async () => {
    const t = text();
    expect(t).toContain('How does your body feel?');
    expect(t).not.toContain('Where does it hurt?');
  });
});
