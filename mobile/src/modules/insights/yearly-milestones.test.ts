import { activityStoryContext, type RecapMoment } from './yearly-moments';
import { describeMilestone, selectYearMilestones } from './yearly-milestones';
import { CODA } from './yearly-coda-motion';
import { JOURNAL } from './yearly-journal-motion';
import { MILESTONES, milestoneCardPose, milestoneClosingFrame, milestoneHold, milestoneTiming } from './yearly-milestone-motion';

const activity = (id: string, date: string, extra: Partial<RecapMoment> = {}): RecapMoment =>
  ({ id, date, kind: 'gym', title: id, duration: 900, ...extra });

it('builds distinct milestones from real dates and records, including activities without photos', () => {
  const first = activity('workout', '2026-02-11', { photo: 123 });
  const longest = activity('hike', '2026-08-03', { duration: 5400, distanceKm: 10.2 });
  const farthest = activity('ride', '2026-08-04', { kind: 'cycle', distanceKm: 24 });
  const latest = activity('run', '2026-11-23', { kind: 'run', photo: 234 });
  const actual = selectYearMilestones([farthest, latest, longest, first]);
  expect(actual.map(({ moment, label }) => [moment.id, label])).toEqual([
    ['workout', 'First photo memory'], ['hike', 'Longest session'],
    ['ride', 'Farthest distance'], ['run', 'Latest photo memory'],
  ]);
  expect(selectYearMilestones([longest])).toEqual([{ moment: longest, label: 'First logged activity' }]);
  expect(selectYearMilestones([])).toEqual([]);
  expect(describeMilestone(actual[1])).toContain('You covered 10.2 km');
  expect(describeMilestone(actual[2])).toContain('longest logged distance');
});

it('uses saved observations, measurements and valid effort without filling in absent facts', () => {
  const walk = activity('walk', '2026-04-19', { kind: 'walk', note: '  The valley opened up.  ', effort: 7, distanceKm: 8.2 });
  expect(describeMilestone({ moment: walk, label: 'Longest session' })).toBe('From your log: “The valley opened up.” You rated the effort 7/10.');
  const ride = activity('ride', '2026-04-20', { kind: 'cycle', distanceKm: 6.4, elevationM: 340, effort: 'hard' });
  expect(activityStoryContext(ride)).toBe('You covered 6.4 km with 340 m of climbing. You logged it as a hard session.');
  expect(activityStoryContext(ride, 'distance')).toBe('You logged 340 m of climbing that day. You logged it as a hard session.');
  expect(activityStoryContext({ ...walk, note: '', effort: 11, distanceKm: null })).toBe('');
  expect(activityStoryContext({ ...walk, note: 'A'.repeat(180), effort: null })).not.toContain('A'.repeat(127));
});

it('keeps featured sessions in the deck and combines their records into one card', () => {
  const first = activity('photo', '2026-02-01', { photo: 123 });
  const ride = activity('ride', '2026-05-01', {
    kind: 'cycle', duration: 5_400, distanceKm: 34, elevationM: 440, note: 'We took the long way home.',
  });
  const featured = activity('memory', '2026-06-08', { note: 'My first early morning session.' });
  const cards = selectYearMilestones([first, ride, featured], [first, ride, { ...ride }, featured]);
  expect(cards.map(card => card.moment.id)).toEqual(['photo', 'ride', 'memory']);
  expect(cards[1]).toMatchObject({
    label: 'Longest session · Farthest distance · Biggest climb',
    metric: '1h 30m · 34 km · 440 m',
  });
  expect(describeMilestone(cards[1])).toContain('We took the long way home.');
  expect(describeMilestone(cards[2])).toContain('My first early morning session.');
});

it('pauses on each card and jumps straight from the last exit to the celebration', () => {
  const start = 1476;
  const { checkpoints, celebration, finish } = milestoneTiming(start, 3);
  expect(checkpoints.map(({ hold }) => hold)).toEqual([
    start, start + MILESTONES.open, start + milestoneHold(1), start + milestoneHold(2),
  ]);
  expect(checkpoints.slice(1).map(({ start: from }) => from)).toEqual(checkpoints.slice(0, -1).map(({ hold }) => hold));
  expect(celebration).toBe(start + milestoneHold(2) + MILESTONES.exit);
  expect(checkpoints.slice(2).map(({ start: from, hold }) => hold - from)).toEqual([8, 8]);
  expect(milestoneClosingFrame(celebration - 1, celebration)).toBe(JOURNAL.end);
  expect(milestoneClosingFrame(celebration, celebration)).toBe(CODA.celebration);
  expect(milestoneClosingFrame(finish, celebration)).toBe(CODA.end);
  const empty = milestoneTiming(start, 0);
  expect(empty.checkpoints).toEqual([]);
  expect(empty.celebration).toBe(start);
  expect(milestoneClosingFrame(start, empty.celebration)).toBe(CODA.celebration);
});

it('zooms continuously and brings the next photo forward in the first frame', () => {
  const pose = (frame: number, index: number) => milestoneCardPose(frame, index, false, 390, 845, 0.355, 13);
  expect(pose(0, 0)).toMatchObject({ scale: 0.355, tilt: -7, caption: 0 });
  for (let frame = 1; frame <= MILESTONES.open; frame++) {
    expect(pose(frame, 0).scale).toBeGreaterThan(pose(frame - 1, 0).scale);
    expect(pose(frame, 0).tilt).toBeGreaterThanOrEqual(pose(frame - 1, 0).tilt);
  }
  const hold = milestoneHold(0);
  expect(pose(hold - MILESTONES.peek, 1).opacity).toBe(0);
  expect(pose(hold, 1).zIndex).toBeLessThan(pose(hold, 0).zIndex);
  expect(pose(hold + 1, 1).zIndex).toBeGreaterThan(pose(hold + 1, 0).zIndex);
  for (let frame = hold + 1; frame <= milestoneHold(1); frame++) {
    expect(pose(frame, 1).scale).toBeGreaterThan(pose(frame - 1, 1).scale);
  }
  expect(pose(hold + 1, 0).x).toBeLessThan(0);
  expect(pose(milestoneHold(1), 0).opacity).toBe(0);
  expect(pose(milestoneHold(1), 1)).toMatchObject({ scale: 1, caption: 1 });
});
