import React, { useState } from 'react';
import { runOnJS, useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { INTRO_FPS } from './yearly-intro-motion';

const PREPARE_FRAMES = INTRO_FPS * 3;

export function YearlyRecapScene({ clock, start, end, prepareFrames = PREPARE_FRAMES, children }: {
  clock: SharedValue<number>;
  start: number;
  end?: number;
  prepareFrames?: number;
  children: React.ReactNode;
}) {
  const prepareAt = start - prepareFrames;
  const [mounted, setMounted] = useState(prepareAt <= 0);
  // The scene's own animated styles still control its visibility and overlaps.
  useAnimatedReaction(
    () => clock.value >= prepareAt && (end === undefined || clock.value <= end),
    (active, previous) => {
      if (active !== previous) runOnJS(setMounted)(active);
    },
  );
  return mounted ? <>{children}</> : null;
}
