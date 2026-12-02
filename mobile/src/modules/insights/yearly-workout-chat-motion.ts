import { keys, ramp } from './yearly-intro-motion';

export function workoutChatLayout(width: number, height: number) {
  const portrait = height > width;
  const panelWidth = Math.min(width * (portrait ? 0.68 : 0.42), height * 0.76);
  const panelHeight = height * (portrait ? 0.76 : 0.93);
  const top = height * (portrait ? 0.135 : 0.12);
  return {
    left: (width - panelWidth) / 2,
    top,
    panelWidth,
    panelHeight,
    promptTop: panelHeight * (portrait ? 0.61 : 0.66),
    galleryTop: panelHeight * 0.775,
    maxZoom: Math.min(1.83, width * 0.94 / panelWidth),
  };
}

export function workoutChatZoom(frame: number) {
  'worklet';
  return keys(frame,
    [1023, 1025, 1027, 1029, 1031, 1034, 1078, 1080, 1082, 1084, 1086, 1088],
    [0, 0.042, 0.29, 0.87, 0.98, 1, 1, 0.83, 0.57, 0.19, 0.02, 0],
  );
}

export function workoutChatScroll(frame: number) {
  'worklet';
  return keys(frame,
    [1088, 1090, 1092, 1094, 1096, 1098, 1100, 1114, 1143],
    [0, 0.052, 0.165, 0.295, 0.425, 0.49, 0.535, 0.545, 0.55],
  );
}

export function workoutChatTypedCount(frame: number, length: number) {
  'worklet';
  return Math.floor(length * ramp(Math.floor(frame), 1043, 1059));
}
