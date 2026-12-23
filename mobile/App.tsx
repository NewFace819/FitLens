/**
 * FitLens app root (React Native CLI).
 * Hydrates shared storage, loads sample data (contract §8), then shows the stack.
 * Home + dock belong to Đỗ Huy; 'Home' is a temporary dev hub for now.
 */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, DevSettings, StatusBar, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AppDock, tabState } from './src/modules/home/Dock';
import { getStartupRoute } from './src/modules/onboarding/onboarding';
import { syncReminderNotifications } from './src/modules/reminders/notifications';
import { startDeviceReminders } from './src/modules/reminders/device';
import { notifyKitScheduler } from './src/modules/reminders/notifykit-scheduler';
import CameraScreen from './src/screens/camera';
import HistoryScreen from './src/screens/history';
import InsightsScreen from './src/screens/insights';
import IntroductionFlow from './src/screens/introduction-flow';
import OnboardingScreen from './src/screens/onboarding';
import ProfileScreen from './src/screens/profile';
import RecapScreen from './src/screens/recap';
import WorkoutScreen from './src/screens/workout';
import CheckInScreen from './src/screens/check-in';
import HomeScreen from './src/screens/home';
import RemindersScreen from './src/screens/reminders';
import RhythmScreen from './src/screens/rhythm';
import { PlanRoute, WorkoutDetailRoute, WorkoutsRoute } from './src/screens/workouts-routes';
import type { RootStackParamList } from './src/shared/routes';
import { prepareStartData } from './src/shared/seed';
import { hydrate, onStorageError, storageReady } from './src/shared/storage';
import { nativePersistence } from './src/shared/storage-native';
import { Button } from './src/ui/components';
import { colors, space, type } from './src/ui/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigation = createNavigationContainerRef<RootStackParamList>();
startDeviceReminders(notifyKitScheduler); // real Android reminders, kept in step with the schedule (Tu)
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.background } };

export default function App() {
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [initialRoute, setInitialRoute] = useState<keyof RootStackParamList>('Home');
  const [route, setRoute] = useState<string | undefined>();
  const trackRoute = () => setRoute(navigation.getCurrentRoute()?.name);

  const load = useCallback(() => {
    setLoadFailed(false);
    hydrate(nativePersistence)
      .then(() => {
        // Going on with nothing loaded would look like a new install, and nothing could be saved.
        if (!storageReady()) {
          setLoadFailed(true);
          return;
        }
        prepareStartData(__DEV__); // sample data in debug builds only; the release APK starts clean (#40)
        const startup = getStartupRoute();
        setInitialRoute(startup.rootRoute);
        setReady(true);
        return syncReminderNotifications(); // never prompts here
      })
      .catch(() => setReady(true));
  }, []);

  useEffect(() => {
    if (__DEV__) {
      DevSettings.addMenuItem('Mascot preview', () => {
        if (navigation.isReady() && navigation.getCurrentRoute()?.name !== 'Welcome') {
          navigation.navigate('MascotPreview');
        }
      });
    }
    load();
  }, [load]);

  // A save that fails is reported on every screen, onboarding included.
  useEffect(() => {
    if (!ready) return undefined;
    return onStorageError(message => Alert.alert('Storage', message));
  }, [ready]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      {ready ? (
        <NavigationContainer ref={navigation} theme={theme} onReady={trackRoute} onStateChange={trackRoute}>
          {/* The dock is pinned below the stack and shows only on the tab screens (Dock.tsx). */}
          <View style={{ flex: 1 }}>
            <Stack.Navigator
              initialRouteName={initialRoute}
              screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
            >
              <Stack.Screen name="Welcome" component={IntroductionFlow} />
              <Stack.Screen name="Home" component={HomeScreen} />
              <Stack.Screen name="Rhythm" component={RhythmScreen} />
              <Stack.Screen name="Reminders" component={RemindersScreen} />
              <Stack.Screen name="CheckIn" component={CheckInScreen} />
              <Stack.Screen name="Workouts" component={WorkoutsRoute} />
              <Stack.Screen name="Plan" component={PlanRoute} />
              <Stack.Screen name="WorkoutDetail" component={WorkoutDetailRoute} />
              {/* Registered up front; placeholders until each owner replaces the screen file. */}
              <Stack.Screen name="Onboarding" component={OnboardingScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
              <Stack.Screen name="Insights" component={InsightsScreen} />
              <Stack.Screen name="Workout" component={WorkoutScreen} />
              <Stack.Screen name="Recap" component={RecapScreen} />
              <Stack.Screen name="History" component={HistoryScreen} />
              <Stack.Screen name="Camera" component={CameraScreen} />
              {__DEV__ ? (
                <Stack.Screen
                  name="MascotPreview"
                  getComponent={() => require('./src/screens/mascot-preview').default}
                />
              ) : null}
            </Stack.Navigator>
          </View>
          <AppDock current={route} onSelect={tab => navigation.reset(tabState(tab))} />
        </NavigationContainer>
      ) : loadFailed ? (
        <View style={{ flex: 1, justifyContent: 'center', gap: space.md, padding: space.lg, backgroundColor: colors.background }}>
          <Text style={type.title} accessibilityRole="header">We couldn’t load your data</Text>
          <Text style={type.body}>
            Your workouts are still on this phone and nothing was changed. Try again, or close FitLens and open it once more.
          </Text>
          <Button title="Try again" onPress={load} />
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
