import React, { useEffect, useState } from 'react';
import { Keyboard, View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ROUTES, type RootStackParamList } from '../../shared/routes';
import { colors } from '../../ui/theme';
import { Icon } from './Icon';

const items = [
  { route: ROUTES.home, label: 'Home', icon: 'home' },
  { route: ROUTES.plan, label: 'Plan', icon: 'plan' },
  { route: ROUTES.history, label: 'History', icon: 'history' },
  { route: ROUTES.insights, label: 'Insights', icon: 'insights' },
] as const;

export type TabRoute = (typeof items)[number]['route'];

/**
 * The dock shows only on the four top-level tabs. Every other screen is either a focused task
 * (workout in progress, camera, check-in, recap, onboarding) or a page opened from a tab with its
 * own Back (workout library, workout detail, profile, reminders, rhythm), so it stays hidden there.
 */
export function showsDock(routeName: string | undefined): routeName is TabRoute {
  return items.some(item => item.route === routeName);
}

/**
 * Navigation state for switching to a tab. Today is the root; every other tab sits directly on
 * top of it, so Android Back from a tab returns to Today and switching tabs never piles up screens.
 */
export function tabState(target: TabRoute) {
  const routes: { name: keyof RootStackParamList }[] =
    target === ROUTES.home ? [{ name: ROUTES.home }] : [{ name: ROUTES.home }, { name: target }];
  return { index: routes.length - 1, routes };
}

/** `current` is null on a page that shows the dock but is not one of the tabs (the activity logging overlay opened from Home). */
export function HomeDock({ current, onSelect }: { current: TabRoute | null; onSelect: (route: TabRoute) => void }) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: '#f0f2e9',
        borderRadius: 30,
        marginHorizontal: 20,
        padding: 6,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: '#ffffffb0',
        elevation: 2,
      }}
    >
      {items.map(item => (
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: item.route === current }}
          accessibilityLabel={item.label}
          testID={`dock-${item.route}`}
          key={item.route}
          onPress={() => item.route !== current && onSelect(item.route)}
          style={{
            flex: 1,
            alignItems: 'center',
            paddingVertical: 10,
            gap: 4,
            borderRadius: 24,
            backgroundColor: item.route === current ? '#e3ead9' : 'transparent',
          }}
        >
          <Icon name={item.icon} />
          <Text style={{ fontSize: 11, color: '#294638' }}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The app-wide dock: pinned under the tab screens, hidden elsewhere and while the keyboard is open. */
export function AppDock({ current, onSelect }: { current: string | undefined; onSelect: (route: TabRoute) => void }) {
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (!showsDock(current) || keyboard) {
    return null;
  }
  return (
    <View testID="app-dock" style={{ backgroundColor: colors.background, paddingTop: 4, paddingBottom: insets.bottom }}>
      <HomeDock current={current} onSelect={onSelect} />
    </View>
  );
}
