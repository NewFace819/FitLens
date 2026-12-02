import {
  MOMENTS,
  PORTRAIT_COLLAGE,
  RIGHT_COLLAGE_TILE_HEIGHTS,
  collageCaptionLead,
  MEMORY_STORIES,
  memoryStoryPose, annualStoryReveal, annualTrackFill,
  momentCollageUp,
  photoCoverBounds,
} from './yearly-moments-motion';
import {
  demoYearlyMoments, summarizeAnnualMovement,
  selectYearlyMoments,
  summarizeOpening,
  type RecapMoment,
} from './yearly-moments';
import { INTRO_FPS, INTRO_FRAMES, tunnelCamera } from './yearly-intro-motion';
import {
  summarizeYearlyActivity, TIME_INSERT_FRAME, TIME_INSERT_LENGTH, TIME_OFFSET,
  YEARLY_ACTIVITY_CUES, YEARLY_TIME_CUE, yearlyActivityTiming, yearlyOriginalFrame,
} from './yearly-activity-chapters';
import {
  CODA,
  codaBadgeFill,
  codaGalleryTravel,
} from './yearly-coda-motion';
import {
  JOURNAL,
  journalCoverProgress,
  journalPanelY,
  journalPanelZoom,
  journalPhotoEntry,
  journalTypedCount,
} from './yearly-journal-motion';
import {
  HIGHLIGHTS,
  collageExitAt,
  effortProgressAt,
  endingWordProgressAt,
} from './yearly-highlight-motion';
import {
  activityCountAt,
  aperturePosition,
  closingZoom,
  featuredWallTile,
  habitCardAngles,
  OPENING,
  OPENING_CHECKPOINTS,
  openingLayout,
  openingStoryFrame,
  recapElapsedFrame,
  recapPlaybackFrame,
  recallExit,
  STORY,
  wallOpeningOffset,
  wallPresence,
  wallTilePose,
  wallTiles,
} from './yearly-story-motion';

describe('yearly recap second act', () => {
  it('continues the tunnel past ten seconds and overlaps the new cards with the outgoing copy', () => {
    expect(STORY.end / INTRO_FPS).toBe(20);
    expect(INTRO_FRAMES / INTRO_FPS).toBe(83.25);
    expect(tunnelCamera(248)).toBeGreaterThan(tunnelCamera(240));
    expect(closingZoom(240)).toBe(1);
    expect(closingZoom(252)).toBeGreaterThan(7);
    expect(STORY.photoEntry).toBeLessThan(STORY.oldCopyEnd);
    expect(recallExit(294)).toBeGreaterThan(1);
    expect(STORY.firstWord - STORY.memoryEnd).toBe(5);
  });

  it('syncs the marker, photo wall and counter to the authored frames', () => {
    expect(aperturePosition(STORY.rewrite)).toBeCloseTo(0.28);
    expect(aperturePosition(346)).toBeGreaterThan(1);
    expect(STORY.count - STORY.wall).toBe(9);
    expect(STORY.countStop - STORY.count).toBe(INTRO_FPS);
    const numbers = Array.from({ length: 25 }, (_, i) =>
      activityCountAt(STORY.count + i, 184),
    );
    expect(numbers[0]).toBe(37);
    expect(numbers[23]).toBe(183);
    expect(numbers[24]).toBe(184);
    expect(numbers.every((n, i) => i === 0 || n > numbers[i - 1])).toBe(true);
    expect(activityCountAt(449, 1)).toBe(0);
    expect(activityCountAt(450, 1)).toBe(1);
    expect(activityCountAt(450, 0)).toBe(0);
  });

  it.each([
    [390, 844],
    [844, 390],
  ])(
    'builds a sparse entrance and a dense finish at %i by %i',
    (width, height) => {
      const tiles = wallTiles(width, height);
      const visible = (frame: number) =>
        tiles.filter(tile => wallTilePose(frame, tile, width, height)[2] > 1)
          .length;
      expect(visible(416)).toBe(0);
      expect(visible(422)).toBeGreaterThan(0);
      expect(visible(422)).toBeLessThan(25);
      expect(visible(425)).toBeGreaterThan(visible(422));
      expect(visible(450)).toBeGreaterThan(700);
      expect(visible(479)).toBe(visible(450));
    },
  );
});

describe('yearly recap moments from 20 to 30 seconds', () => {
  it('gives the opening text more time and preserves the card beats and later checkpoints', () => {
    expect(recapElapsedFrame(24)).toBe(29);
    expect(recapElapsedFrame(222) - recapElapsedFrame(206)).toBe(20);
    expect(recapElapsedFrame(54) - recapElapsedFrame(39)).toBe(15);
    expect(recapElapsedFrame(206) - recapElapsedFrame(170)).toBe(36);
    expect(recapElapsedFrame(278) - recapElapsedFrame(222)).toBe(56);
    for (const frame of [0, 12.5, 24, 39, 64.25, 81, 118, 195, 214, 222, 278, 361, 613, 1900]) {
      expect(recapPlaybackFrame(recapElapsedFrame(frame))).toBeCloseTo(frame);
    }
  });

  it('keeps the reading states in order and rejoins the authored timeline at second 30', () => {
    expect(openingStoryFrame(0)).toBe(0);
    expect(openingStoryFrame(302)).toBe(STORY.countStop);
    expect(openingStoryFrame(402)).toBe(OPENING.personality);
    expect(openingStoryFrame(496)).toBe(OPENING.memory);
    expect(openingStoryFrame(545)).toBe(OPENING.memorySettled);
    expect(openingStoryFrame(652)).toBe(OPENING.memoryExit);
    expect(openingStoryFrame(720)).toBe(HIGHLIGHTS.start);
    expect(openingStoryFrame(780)).toBe(780);
    for (let frame = 1; frame <= 720; frame++) {
      expect(openingStoryFrame(frame)).toBeGreaterThan(openingStoryFrame(frame - 1));
    }
  });

  it.each([[320, 620], [390, 844], [430, 932], [844, 390]])(
    'opens around the chart with photos at both sides and leaves the featured tile visible at %i by %i',
    (width, height) => {
      const tiles = wallTiles(width, height);
      const { unit } = openingLayout(width, height);
      const settled = openingStoryFrame(OPENING_CHECKPOINTS.habit.hold);
      const opening = wallOpeningOffset(settled, unit, true);
      const strongest = tiles.find(tile => tile.separation > 0.95 && tile.v > 0)!;
      const yAt = (tile: typeof strongest, offset: number) => wallTilePose(settled, tile, width, height, offset)[1];
      expect(yAt(strongest, opening) - yAt(strongest, 0)).toBeGreaterThan(unit * 0.1);
      expect(wallOpeningOffset(settled, unit, false)).toBeLessThan(opening);

      for (const side of [-1, 1]) {
        const outer = tiles.find(tile => side * tile.x > unit * 0.46 && Math.abs(tile.y) < unit * 0.04)!;
        expect(outer).toBeDefined();
        expect(yAt(outer, opening)).toBe(yAt(outer, 0));
      }

      const tile = featuredWallTile(tiles);
      const [x, y, size] = wallTilePose(OPENING.memory, tile, width, height);
      expect(x - size / 2).toBeGreaterThan(width / 2);
      expect(x + size / 2).toBeLessThan(width);
      expect(y + size / 2).toBeLessThan(height);
      expect(size).toBeGreaterThan(0);
    },
  );

  it('lets the photo wall recede at each reading stop', () => {
    const [count, habit, memory] = Object.values(OPENING_CHECKPOINTS)
      .map(({ hold }) => openingStoryFrame(hold));
    expect(wallPresence(count, true)).toBeLessThan(1);
    expect(wallPresence(habit, true)).toBeLessThan(wallPresence(count, true));
    expect(wallPresence(memory, true)).toBeLessThan(wallPresence(habit, true));
    expect(wallPresence(memory, true)).toBe(0);
  });

  it('holds the completed counter and both tilted cards before their exits', () => {
    const count = openingStoryFrame(OPENING_CHECKPOINTS.activities.hold);
    const habit = openingStoryFrame(OPENING_CHECKPOINTS.habit.hold);
    const memory = openingStoryFrame(OPENING_CHECKPOINTS.memory.hold);
    expect(count).toBeGreaterThan(OPENING.activityMixSettled);
    expect(count).toBeLessThan(OPENING.personality - 13);
    expect(habit).toBeGreaterThan(554);
    expect(habit).toBeLessThan(565);
    expect(habitCardAngles(habit)).toEqual({ roll: 4.5, yaw: -11, pitch: 5 });
    expect(memory).toBeGreaterThan(OPENING.memorySettled);
    expect(memory).toBeLessThan(OPENING.memoryExit);
  });

  it('opens both stories, then centers each in turn while its neighbor retreats', () => {
    expect(memoryStoryPose(561, 0, true)).toMatchObject({ x: -0.228, focus: 0, opacity: 1 });
    expect(memoryStoryPose(561, 1, true)).toMatchObject({ x: 0.228, focus: 0, opacity: 1 });
    const first = memoryStoryPose(MEMORY_STORIES.first.hold, 0, true);
    expect(first.x).toBeCloseTo(0);
    expect(first.focus).toBe(1);
    expect(memoryStoryPose(MEMORY_STORIES.first.hold, 1, true).x).toBeGreaterThan(0.72);
    expect(memoryStoryPose(MEMORY_STORIES.first.hold, 1, true).retreat).toBe(1);
    expect(memoryStoryPose(MEMORY_STORIES.second.hold, 1, true)).toMatchObject({ x: 0, focus: 1 });
    expect(memoryStoryPose(MEMORY_STORIES.second.hold, 0, true).x).toBeLessThan(-0.72);
    expect(memoryStoryPose(MEMORY_STORIES.second.hold, 0, true).retreat).toBe(1);
    expect(memoryStoryPose(MEMORY_STORIES.first.hold, 0, false)).toMatchObject({ x: 0, focus: 1 });
  });

  it('makes extra room for the activity breakdown only during the opening count', () => {
    const count = openingStoryFrame(OPENING_CHECKPOINTS.activities.hold);
    const habit = openingStoryFrame(OPENING_CHECKPOINTS.habit.hold);
    expect(wallOpeningOffset(count, 390, true, true)).toBeGreaterThan(wallOpeningOffset(count, 390, true));
    expect(wallOpeningOffset(habit, 390, true, true)).toBe(wallOpeningOffset(habit, 390, true));
    expect(wallOpeningOffset(OPENING.memory, 390, false, true)).toBe(wallOpeningOffset(OPENING.memory, 390, false));
  });

  it('starts the collage as the featured photo leaves and retains its handoff', () => {
    expect(MOMENTS.collageRight).toBeGreaterThan(OPENING.memoryExit);
    expect(MOMENTS.collageRight).toBeLessThan(OPENING.memoryGone);
    expect(MOMENTS.collageLeft - MOMENTS.collageRight).toBe(2);
    expect(momentCollageUp(713, 704)).toBeGreaterThan(0);
    expect(collageCaptionLead(711)).toBe(0);
    expect(collageCaptionLead(713)).toBeGreaterThan(0);
    expect(collageCaptionLead(720)).toBe(0);
    expect(MOMENTS.end).toBe(HIGHLIGHTS.start);
  });

  it('derives the opening claims and the breakdown from the 188 sample sessions', () => {
    const moments = demoYearlyMoments(2026);
    const opening = summarizeOpening(moments);
    expect(moments).toHaveLength(188);
    expect(new Set(moments.map(moment => moment.id)).size).toBe(188);
    expect(opening.activeDays).toBe(new Set(moments.map(moment => moment.date)).size);
    expect(opening.activeDays).toBe(173);
    expect(opening.activityMix.map(({ kind, count }) => [kind, count])).toEqual([
      ['gym', 93], ['walk', 48], ['cycle', 46], ['run', 1],
    ]);
    expect(opening.activityMix.reduce((total, item) => total + item.count, 0)).toBe(moments.length);
    expect(opening.habit).toEqual({
      type: 'weekday',
      title: 'Tuesdays',
      days: [
        { label: 'Mo', count: 1, peak: false },
        { label: 'Tu', count: 46, peak: true },
        { label: 'We', count: 34, peak: false },
        { label: 'Th', count: 12, peak: false },
        { label: 'Fr', count: 34, peak: false },
        { label: 'Sa', count: 13, peak: false },
        { label: 'Su', count: 33, peak: false },
      ],
    });
    expect(summarizeOpening(moments.map(moment => ({ ...moment, startHour: undefined })))).toEqual(opening);
  });

  it('leaves out the habit when there is too little data or a tie', () => {
    const moments = demoYearlyMoments(2026).slice(0, 2);
    expect(summarizeOpening(moments).habit).toBeNull();
    const sameActivity = ['2026-01-01', '2026-01-02', '2026-01-03'].map(date => ({ ...moments[0], date }));
    expect(summarizeOpening(sameActivity).habit).toMatchObject({ type: 'activity', count: 3 });
    const otherActivity = sameActivity.map(moment => ({ ...moment, kind: 'walk' as const }));
    expect(summarizeOpening([...sameActivity, ...otherActivity]).habit).toBeNull();
  });

  it('keeps every portrait collage tile inside the frame through the final lift', () => {
    const { leftTop, rightTop, tileHeight, gap, lift } = PORTRAIT_COLLAGE;
    const rightHeight = RIGHT_COLLAGE_TILE_HEIGHTS.reduce(
      (sum, height) => sum + height,
      0,
    );
    expect(leftTop + tileHeight * 2 + gap).toBeLessThan(1);
    expect(rightTop + tileHeight * rightHeight + gap * 2).toBeLessThan(1);
    expect(Math.min(leftTop, rightTop) - lift).toBeGreaterThanOrEqual(0.13);
  });

  it('uses photographed cards throughout the sample', () => {
    const sample = selectYearlyMoments(demoYearlyMoments(2026));
    expect(sample.first?.photo).toBeDefined();
    expect(sample.second?.photo).toBeDefined();
    expect(sample.highlight?.photo).toBeDefined();
    expect(sample.isLongest).toBe(true);
    expect(sample.collage).toHaveLength(5);
    expect(sample.collage.every(moment => !!moment.photo)).toBe(true);
  });

  it('keeps the highlight tied to its photo and avoids a false longest claim', () => {
    const short: RecapMoment = {
      id: 'walk',
      date: '2026-07-01',
      title: 'Park loop',
      kind: 'walk',
      duration: 3600,
      photo: { uri: 'file:///park.jpg' },
    };
    const long = { ...short, id: 'hike', duration: 7200, photo: undefined };
    const selected = selectYearlyMoments([short, long]);
    expect(selected.highlight).toEqual(short);
    expect(selected.metric).toBe('1h');
    expect(selected.isLongest).toBe(false);
    expect(selectYearlyMoments([short, { ...long, kind: 'gym' }]).isLongest).toBe(false);
    expect(selectYearlyMoments([short, { ...long, duration: short.duration }]).isLongest).toBe(false);
    expect(selected.first).toBeUndefined();
    expect(selected.second).toBeUndefined();
    expect(selectYearlyMoments([long]).highlight).toEqual(long);
  });

  it.each([[320, 620], [390, 844], [430, 932], [844, 390]])(
    'keeps the hiker and the skyline visible in the print at %i by %i',
    (width, height) => {
      const photoWidth = Math.min(width * 0.43, height * 0.36);
      const photoHeight = photoWidth * 1.62;
      const image = photoCoverBounds(photoWidth, photoHeight, 427, 640, 0.55);
      const skyline = image.top + image.height * 195 / 640;
      const hikerFeet = image.top + image.height * 448 / 640;
      expect(skyline).toBeGreaterThan(0);
      expect(hikerFeet).toBeLessThan(photoHeight);
    },
  );
});

describe('yearly recap highlights from 30 to 40 seconds', () => {
  it('plays the time checkpoint right after the memory stories and holds after the month enters', () => {
    expect(YEARLY_TIME_CUE.start + TIME_OFFSET).toBe(MEMORY_STORIES.exit);
    expect(YEARLY_TIME_CUE.hold).toBeGreaterThan(781);
    expect(yearlyOriginalFrame(YEARLY_TIME_CUE.hold + TIME_OFFSET, TIME_INSERT_LENGTH))
      .toBe(openingStoryFrame(TIME_INSERT_FRAME));
    expect(yearlyOriginalFrame(YEARLY_TIME_CUE.end + TIME_OFFSET + 1, TIME_INSERT_LENGTH))
      .toBe(HIGHLIGHTS.start);
    const cues = [YEARLY_TIME_CUE, ...Object.values(YEARLY_ACTIVITY_CUES)];
    expect(YEARLY_ACTIVITY_CUES.places.end).toBe(JOURNAL.start);
    for (const { start, hold, end } of cues) {
      expect(hold).toBeGreaterThan(start + 15);
      expect(end).toBeGreaterThan(hold);
    }
  });

  it('plays the available stats consecutively before handing off to the original photo cards', () => {
    const { energy, places } = YEARLY_ACTIVITY_CUES;
    for (const hasTime of [true, false]) {
      for (const cues of [[], [energy], [places], [energy, places]]) {
        const { offset, insertedFrames } = yearlyActivityTiming(hasTime, cues);
        if (cues.length) {
          const timeEnd = TIME_INSERT_FRAME + (hasTime ? TIME_INSERT_LENGTH : 0);
          expect(offset + cues[0].start).toBe(timeEnd - (hasTime ? 2 : 0));
          for (const { hold } of cues) {
            expect(yearlyOriginalFrame(offset + hold, insertedFrames)).toBe(openingStoryFrame(TIME_INSERT_FRAME));
          }
        }
        for (const frame of [HIGHLIGHTS.start, HIGHLIGHTS.thirdCard, JOURNAL.wave, JOURNAL.end]) {
          expect(yearlyOriginalFrame(frame + insertedFrames, insertedFrames)).toBe(frame);
        }
      }
    }
    expect(places.start).toBe(energy.end);
  });

  it('totals recorded distance and ascent without treating missing readings as zero sessions', () => {
    const [gym, walk, hike, cycle] = demoYearlyMoments(2026);
    expect(summarizeAnnualMovement([gym])).toEqual([]);
    const stories = summarizeAnnualMovement([
      { ...gym, distanceKm: Infinity, elevationM: -10 }, walk, hike, cycle,
    ]);
    expect(stories[0]).toMatchObject({
      kind: 'distance', total: expect.closeTo(39.7),
      lanes: [{ key: 'cycle', km: 26.4 }, { key: 'walk', km: expect.closeTo(13.3) }],
    });
    expect(stories[1]).toMatchObject({ kind: 'elevation', total: 723 });
    const elevation = stories[1];
    if (elevation.kind !== 'elevation') throw new Error('Expected elevation');
    expect(elevation.months[10]).toBe(465);
    expect(elevation.months[0]).toBe(0);
  });

  it('shortens the handoff when annual measurements are missing', () => {
    const { first, second, exit } = MEMORY_STORIES;
    expect(recapElapsedFrame(exit, 0) - recapElapsedFrame(first.start, 0)).toBe(12);
    expect(recapElapsedFrame(second.hold, 1) - recapElapsedFrame(first.hold, 1)).toBe(3);
    for (const count of [0, 1, 2]) {
      for (const frame of [220, first.start, 520, first.hold, 620, second.hold, exit, 900]) {
        expect(recapPlaybackFrame(recapElapsedFrame(frame, count), count)).toBeCloseTo(frame);
      }
    }
  });

  it('starts the lanes together, holds the short lane first and reveals elevation after focus', () => {
    expect(annualTrackFill(573, 0.7, 0)).toBe(0);
    expect(annualTrackFill(576, 0.7, 0)).toBeGreaterThan(0);
    expect(annualTrackFill(576, 0.13, 2)).toBeGreaterThan(0);
    expect(annualTrackFill(599, 0.13, 2)).toBe(0.13);
    expect(annualTrackFill(599, 0.7, 0)).toBeLessThan(0.7);
    expect(annualTrackFill(MEMORY_STORIES.first.hold, 0.7, 0)).toBe(0.7);
    expect(annualStoryReveal(MEMORY_STORIES.second.start + 15, 1)).toBe(0);
    expect(annualStoryReveal(MEMORY_STORIES.second.hold, 1)).toBe(1);
  });

  it('uses the actual outdoor session by distance and ignores unrelated activity photos', () => {
    const [gym, walk, hike, cycle] = demoYearlyMoments(2026);
    const ride = { ...cycle, distanceKm: 34.6, elevationM: 390, photo: undefined };
    const summary = summarizeYearlyActivity([
      { ...gym, distanceKm: 100 }, { ...walk, distanceKm: 3.9 }, { ...hike, distanceKm: 9.2 }, ride,
    ], false);
    expect(summary.showPlaces).toBe(true);
    expect(summary.trip).toEqual(ride);
  });

  it('uses recorded durations and the same energy estimates as Monthly for the sample', () => {
    const moments = demoYearlyMoments(2026);
    const summary = summarizeYearlyActivity(moments, true);
    expect(summary.duration).toBe(moments.reduce((sum, moment) => sum + moment.duration, 0));
    expect(summary.timeItems.reduce((sum, item) => sum + item.seconds, 0)).toBe(summary.duration);
    expect(summary.peakPhoto?.date.slice(0, 7)).toBe('2026-06');
    expect(summary.kcal).toBe(summary.energyItems.reduce((sum, item) => sum + item.kcal, 0));
    expect(summary.showEnergy).toBe(true);
    expect(summary.showPlaces).toBe(true);
    expect(summarizeYearlyActivity(moments.slice(0, 1), false)).toMatchObject({
      kcal: 0, showEnergy: false, showPlaces: false,
    });
  });

  it('groups unclassified time and leaves the photo empty when the busiest month has none', () => {
    const [gym] = demoYearlyMoments(2026);
    const summary = summarizeYearlyActivity([
      gym,
      { ...gym, id: 'other', date: '2026-06-07', kind: 'other', duration: 7200, photo: undefined },
    ], false);
    expect(summary.peak).toBe(5);
    expect(summary.peakPhoto).toBeUndefined();
    expect(summary.timeItems).toMatchObject([
      { kind: 'gym', seconds: gym.duration },
      { kind: 'other', label: 'Other activities', seconds: 7200 },
    ]);
  });

  it('hands off the collage and matches the 24 fps chapter boundaries', () => {
    expect(HIGHLIGHTS.start).toBe(30 * INTRO_FPS);
    expect(HIGHLIGHTS.end).toBe(JOURNAL.start);
    expect(collageExitAt(720)).toBe(0);
    expect(collageExitAt(723)).toBe(0.5);
    expect(collageExitAt(726)).toBe(1);
    expect(HIGHLIGHTS.secondCard).toBe(792);
    expect(HIGHLIGHTS.thirdCard).toBe(851);
    expect(HIGHLIGHTS.closingTitle - HIGHLIGHTS.thirdExit).toBe(11);
    expect(HIGHLIGHTS.closingAccent - HIGHLIGHTS.closingCut).toBe(3);
  });

  it('fills the meter progressively and reveals each closing word in order', () => {
    expect(effortProgressAt(805)).toBe(0);
    expect(effortProgressAt(820)).toBe(0.5);
    expect(effortProgressAt(835)).toBe(1);
    expect(endingWordProgressAt(919, 0)).toBeGreaterThan(0);
    expect(endingWordProgressAt(919, 1)).toBe(0);
    expect(endingWordProgressAt(928, 3)).toBe(1);
  });
});

describe('yearly recap journal from 40 to 50 seconds', () => {
  it('keeps the hold, panel entrance, zoom, and prompt on the authored frames', () => {
    expect(JOURNAL.start).toBe(40 * INTRO_FPS);
    expect(JOURNAL.panelIn).toBe(980);
    expect(journalPanelY(981)).toBeGreaterThan(journalPanelY(991));
    expect(journalPanelZoom(1033)).toBeCloseTo(1.72);
    expect(journalPanelZoom(1090)).toBe(1);
    expect(journalTypedCount(JOURNAL.caret, 24)).toBe(0);
    expect(journalTypedCount(JOURNAL.wrap, 24)).toBeGreaterThan(0);
    expect(journalTypedCount(JOURNAL.typed, 24)).toBe(24);
  });

  it('staggers the photos and expands the cover after the gallery cut', () => {
    expect(journalPhotoEntry(1093, JOURNAL.photoRight)).toBeGreaterThan(
      journalPhotoEntry(1093, JOURNAL.photoCenter),
    );
    expect(journalPhotoEntry(1093, JOURNAL.photoLeft)).toBe(0);
    expect(JOURNAL.title).toBe(1144);
    expect(JOURNAL.preview).toBe(1168);
    expect(journalCoverProgress(1180)).toBe(0);
    expect(journalCoverProgress(1185)).toBeCloseTo(0.55);
    expect(journalCoverProgress(JOURNAL.coverFull)).toBe(1);
    expect(JOURNAL.end / INTRO_FPS).toBe(50);
  });

  it('holds the native title across 40 seconds before bringing in the journal', () => {
    expect(HIGHLIGHTS.closingCut / INTRO_FPS).toBe(39.5);
    expect(HIGHLIGHTS.closingCut).toBeLessThan(JOURNAL.start);
    expect(JOURNAL.panelIn).toBeGreaterThan(JOURNAL.start);
  });
});

describe('yearly recap closing scenes', () => {
  it('keeps the celebration, right-to-left gallery and final mark on their 24 fps cues', () => {
    expect([CODA.celebration, CODA.gallery, CODA.badge, CODA.wordmark]).toEqual([1669, 1706, 1799, 1931]);
    expect(codaGalleryTravel(CODA.celebration)).toBe(0);
    expect(codaGalleryTravel(1730) - codaGalleryTravel(1720)).toBeLessThan(codaGalleryTravel(1780) - codaGalleryTravel(1770));
    expect(codaGalleryTravel(CODA.blueCard)).toBeLessThan(
      codaGalleryTravel(CODA.greenCard),
    );
    expect(codaGalleryTravel(1804)).toBeGreaterThan(
      codaGalleryTravel(CODA.galleryOut),
    );
    expect(codaBadgeFill(1828)).toBe(0);
    expect(codaBadgeFill(1833)).toBe(1);
    expect(codaBadgeFill(CODA.markAlone)).toBe(0);
    expect(CODA.wordmark).toBeGreaterThan(CODA.markAlone);
    expect(CODA.end).toBe(INTRO_FRAMES);
    expect(CODA.end - CODA.celebration).toBe(329);
  });
});
