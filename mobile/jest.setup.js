/* global jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-worklets', () => ({
  __esModule: true,
  createSerializable: (v) => v,
  runOnUI: (fn) => fn,
  runOnJS: (fn) => fn,
  useWorkletCallback: (fn) => fn,
  scheduleOnUI: (fn) => fn,
  scheduleOnRN: (fn) => fn,
}));

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text, Image, ScrollView } = require('react-native');
  const Animated = {
    View,
    Text,
    Image,
    ScrollView,
    createAnimatedComponent: (Comp) => Comp,
  };
  return {
    __esModule: true,
    default: Animated,
    useSharedValue: (init) => ({ value: init }),
    useDerivedValue: (fn) => ({ value: fn() }),
    useAnimatedStyle: (fn) => fn(),
    useAnimatedProps: (fn) => fn(),
    useAnimatedScrollHandler: (fn) => fn,
    FadeInDown: { duration: () => ({ withInitialValues: () => ({}) }) },
    useReducedMotion: () => true,
    useAnimatedReaction: (prepare, react) => React.useEffect(() => {
      react(prepare(), null);
    }, [prepare, react]),
    withSpring: (val) => val,
    withTiming: (val) => val,
    withSequence: (...vals) => vals[vals.length - 1],
    withDelay: (_d, val) => val,
    cancelAnimation: jest.fn(),
    interpolate: (x, input, output) => {
      if (input.length < 2 || output.length < 2) return output[0] ?? x;
      const ratio = Math.max(0, Math.min(1, (x - input[0]) / (input[1] - input[0] || 1)));
      return output[0] + ratio * (output[1] - output[0]);
    },
    interpolateColor: (_x, _input, output) => output[0] ?? '#000000',
    Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
    Easing: {
      linear: (t) => t,
      ease: (t) => t,
      bezier: () => (t) => t,
      inOut: () => (t) => t,
    },
    runOnJS: (fn) => fn,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const { View } = require('react-native');
  const makePan = () => {
    const chain = {
      activeOffsetX: () => chain,
      activeOffsetY: () => chain,
      failOffsetX: () => chain,
      failOffsetY: () => chain,
      onBegin: () => chain,
      onStart: () => chain,
      onUpdate: () => chain,
      onEnd: () => chain,
      onFinalize: () => chain,
    };
    return chain;
  };
  return {
    GestureHandlerRootView: (props) => React.createElement(View, props),
    GestureDetector: ({ children }) => children,
    Gesture: {
      Pan: makePan,
      Tap: makePan,
      Simultaneous: () => makePan(),
      Exclusive: () => makePan(),
      Race: () => makePan(),
    },
  };
});

jest.mock('@shopify/react-native-skia', () => {
  const React = require('react');
  const { View } = require('react-native');
  const stub = (name) => (props) =>
    React.createElement(View, { testID: `skia-${name}`, ...props });
  const makePath = () => ({
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    cubicTo: jest.fn(),
    close: jest.fn(),
    reset: jest.fn(),
    addRRect: jest.fn(),
    interpolate: () => makePath(),
    isInterpolatable: () => true,
  });
  return {
    Canvas: stub('canvas'),
    Group: stub('group'),
    Path: stub('path'),
    LinearGradient: stub('linear-gradient'),
    RoundedRect: stub('rounded-rect'),
    Circle: stub('circle'),
    Image: stub('image'),
    Blur: stub('blur'),
    Fill: stub('fill'),
    Rect: stub('rect'),
    useImage: () => null,
    matchFont: () => null,
    Skia: {
      Path: {
        Make: makePath,
        Polygon: makePath,
      },
    },
  };
});

jest.mock('react-native-liquid-glassmorphism', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    LiquidGlassView: (props) =>
      React.createElement(View, { testID: 'liquid-glass-view', ...props }),
    getGlassCapabilities: jest.fn(() => ({
      supported: true,
      tier: 'refraction',
      osVersion: 34,
      supportsNativeGlass: false,
      supportsBlur: true,
      supportsRefraction: true,
      supportsShapes: true,
    })),
    isLiquidGlassSupported: jest.fn(() => true),
    useGlassSupport: jest.fn(() => ({
      supported: true,
      tier: 'refraction',
      osVersion: 34,
      supportsNativeGlass: false,
      supportsBlur: true,
      supportsRefraction: true,
      supportsShapes: true,
    })),
  };
});

jest.mock('react-native-notify-kit', () => require('react-native-notify-kit/jest-mock'));

// The Android clock dialog is native. Tests set `nextTime` (or 'dismiss') before opening it.
jest.mock('@react-native-community/datetimepicker', () => {
  const picker = {
    nextTime: null,
    open: jest.fn(({ onChange, onValueChange, onDismiss }) => {
      if (picker.nextTime === 'dismiss' || !picker.nextTime) {
        if (onDismiss) onDismiss();
        else onChange?.({ type: 'dismissed' }, undefined);
        return;
      }
      const [h, m] = picker.nextTime.split(':').map(Number);
      const date = new Date();
      date.setHours(h, m, 0, 0);
      (onValueChange ?? onChange)?.({ type: 'set' }, date);
    }),
  };
  return { DateTimePickerAndroid: picker };
});

jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const stub = (props) => React.createElement(View, props);
  return { MapView: stub, Camera: stub, ShapeSource: stub, LineLayer: stub, CircleLayer: stub };
});
