import { keys, ramp } from './yearly-intro-motion';

export const HIGHLIGHTS = {
  start: 720,
  collageGone: 726,
  introTitle: 728,
  firstBadge: 752,
  firstTitle: 757,
  firstSecondLine: 761,
  routeStart: 763,
  routeFinish: 777,
  firstExit: 785,
  secondCard: 792,
  secondBadge: 793,
  secondTitle: 795,
  secondSecondLine: 799,
  meterStart: 806,
  meterFinish: 835,
  secondExit: 843,
  thirdCard: 851,
  thirdTitle: 853,
  thirdBadge: 855,
  thirdSecondLine: 857,
  trailReveal: 859,
  trailLift: 876,
  daylightStart: 884,
  daylightFinish: 903,
  thirdExit: 908,
  closingTitle: 919,
  closingExit: 945,
  closingCut: 948,
  closingAccent: 951,
  end: 960,
} as const;

export function collageExitAt(frame: number) {
  'worklet';
  return keys(
    frame,
    [720, 721, 722, 723, 724, 725, 726],
    [0, 0.14, 0.31, 0.5, 0.7, 0.88, 1],
  );
}

export function chapterEntryAt(frame: number, start: number, finish: number) {
  'worklet';
  const progress = ramp(frame, start, finish);
  return 1 - (1 - progress) ** 3;
}

export function chapterExitAt(frame: number, start: number, finish: number) {
  'worklet';
  return ramp(frame, start, finish) ** 3;
}

export function effortProgressAt(frame: number) {
  'worklet';
  return keys(
    frame,
    [805, 809, 815, 820, 827, 831, 835],
    [0, 0.07, 0.27, 0.5, 0.81, 0.93, 1],
  );
}

export function endingWordProgressAt(frame: number, index: number) {
  'worklet';
  const start = HIGHLIGHTS.closingTitle + index * 2;
  return ramp(frame, start - 0.5, start + 3);
}
