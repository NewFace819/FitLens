/**
 * Isolated 60fps count-up `<CountUpText>` leaf & safe Reanimated easing curves.
 * Keeping the `requestAnimationFrame` state inside a tiny leaf `<Text>` prevents
 * re-rendering heavy parent trees (Skia Canvas, SVG charts, food grids) every frame.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { Easing } from 'react-native-reanimated';

declare const jest: unknown;

export const RECAP_EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
export const RECAP_EASE_POP = Easing.bezier(0.34, 1.45, 0.64, 1);

export const IS_JEST_ENV = typeof jest !== 'undefined';

/**
 * Counts smoothly from 0 -> target once `active` flips true (one-shot per mount).
 * Uses easeOutQuad (`1 - (1-t)^2`) so early numbers climb evenly without big initial jumps.
 */
export function useCountUp(
  target: number,
  active: boolean,
  durationMs = 1100,
): number {
  const [value, setValue] = useState<number>(() => (IS_JEST_ENV ? target : 0));
  const completedRef = useRef<boolean>(IS_JEST_ENV);

  useEffect(() => {
    if (IS_JEST_ENV) {
      setValue(target);
      return;
    }
    if (!active) {
      if (!completedRef.current) setValue(0);
      return;
    }
    if (completedRef.current) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const startMs = Date.now();
    const tick = () => {
      const elapsed = Date.now() - startMs;
      const t = Math.min(1, elapsed / Math.max(1, durationMs));
      const eased = 1 - (1 - t) * (1 - t);
      setValue(target * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        completedRef.current = true;
        setValue(target);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      completedRef.current = true;
    };
  }, [active, durationMs, target]);

  return value;
}

type CountUpTextProps = {
  target: number;
  active: boolean;
  durationMs?: number;
  format?: (val: number) => string;
  style?: StyleProp<TextStyle>;
  textProps?: Omit<TextProps, 'style' | 'children'>;
};

const defaultFormat = (v: number) => Math.round(v).toLocaleString('en-US');

/**
 * Memoized single-Text leaf for smooth count-up without re-rendering parent charts.
 */
export const CountUpText = React.memo(
  ({
    target,
    active,
    durationMs = 1150,
    format = defaultFormat,
    style,
    textProps,
  }: CountUpTextProps) => {
    const val = useCountUp(target, active, durationMs);
    return React.createElement(Text, { style, ...textProps }, format(val));
  },
);
