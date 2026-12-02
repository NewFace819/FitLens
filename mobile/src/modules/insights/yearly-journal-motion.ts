import { keys, ramp, smooth } from './yearly-intro-motion';

export const JOURNAL = {
  start: 960,
  panelIn: 980,
  mark: 992,
  eyebrow: 994,
  headline: 1003,
  prompt: 1015,
  zoomIn: 1024,
  focus: 1039,
  caret: 1043,
  type: 1044,
  wrap: 1051,
  typed: 1059,
  zoomOut: 1077,
  photoRight: 1089,
  photoCenter: 1092,
  photoLeft: 1098,
  response: 1099,
  galleryRest: 1120,
  title: 1144,
  titleAccent: 1146,
  wave: 1153,
  sweep: 1164,
  preview: 1168,
  waveGone: 1174,
  cover: 1181,
  coverFull: 1195,
  end: 1200,
} as const;

export function journalPanelY(frame: number) {
  'worklet';
  return keys(
    frame,
    [980, 981, 983, 986, 991, 996],
    [0.84, 0.78, 0.46, 0.12, 0.012, 0],
  );
}

export function journalPanelZoom(frame: number) {
  'worklet';
  return keys(
    frame,
    [1023, 1025, 1027, 1030, 1033, 1076, 1080, 1083, 1087, 1090],
    [1, 1.04, 1.27, 1.62, 1.72, 1.72, 1.5, 1.22, 1.02, 1],
  );
}

export function journalTypedCount(frame: number, length: number) {
  'worklet';
  const progress = keys(
    frame,
    [1043, 1044, 1046, 1049, 1051],
    [0, 0.2, 0.41, 0.76, 1],
  );
  return Math.floor(length * progress);
}

export function journalPhotoEntry(frame: number, start: number) {
  'worklet';
  return smooth(ramp(frame, start - 0.5, start + 10));
}

export function journalCoverProgress(frame: number) {
  'worklet';
  return keys(
    frame,
    [1180, 1181, 1183, 1185, 1188, 1192, 1195],
    [0, 0.045, 0.32, 0.55, 0.76, 0.94, 1],
  );
}
