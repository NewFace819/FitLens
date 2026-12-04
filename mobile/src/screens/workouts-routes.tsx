/**
 * Stack routes for Hải's screens: Workouts, WorkoutDetail, Plan. The screens take the store and
 * callbacks as props (so tests can render them alone); navigation lives only here.
 */
import { useEffect } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getNextWeekAdjustment } from '../modules/checkin/next-week';
import { getHistory } from '../modules/history/history';
import { getProfile, saveProfilePreferences } from '../modules/profile/profile';
import { enableDefaultReminderIfUnset } from '../modules/reminders/reminders';
import { noteProfileGoalChange } from '../modules/rhythm/rhythm';
import { getStore } from '../modules/workouts/store';
import { aiUsesLeft, suggestWeek, wakeBackend } from '../modules/workouts/ai-plan';
import { AI_WEEKLY_LIMIT, PLAN_API_URL } from '../shared/config';
import { goBackOrHome, useAppNavigation, useAppRoute } from '../navigation';
import { TopBar } from '../ui/components';
import { colors } from '../ui/theme';
import { useStore } from '../ui/use-store';
import PlanScreen from './PlanScreen';
import WorkoutDetailScreen from './WorkoutDetailScreen';
import WorkoutsScreen from './WorkoutsScreen';

const style = { flex: 1, backgroundColor: colors.background };

function currentCautionRegions() {
  return {
    profile: getProfile().avoidRegions,
  };
}

export function WorkoutsRoute() {
  useStore();
  const nav = useAppNavigation();
  const cautionRegions = currentCautionRegions();
  return (
    <SafeAreaView style={style} edges={['top', 'bottom']}>
      <TopBar title="Workout library" />
      <WorkoutsScreen
        store={getStore()}
        onOpenWorkout={(workout) => nav.navigate('WorkoutDetail', { workout })}
        onStart={(workout) => nav.navigate('Workout', { workout })}
        onStartExercise={(exercise) => nav.navigate('Workout', { exercise })}
        cautionRegions={cautionRegions}
        exerciseCautionRegions={cautionRegions}
      />
    </SafeAreaView>
  );
}

/** One workout, opened from another screen (contract §12 param `workout`). Missing/unknown → back. */
export function WorkoutDetailRoute() {
  useStore();
  const nav = useAppNavigation();
  const workoutId = useAppRoute<'WorkoutDetail'>().params?.workout;
  const exists = !!workoutId && !!getStore().getWorkout(workoutId);
  const cautionRegions = currentCautionRegions();
  useEffect(() => {
    if (!exists) goBackOrHome(nav);
  }, [exists, nav]);
  if (!exists) return null;
  return (
    <SafeAreaView style={style} edges={['top', 'bottom']}>
      <TopBar title="Workout" />
      <WorkoutDetailScreen
        store={getStore()}
        workoutId={workoutId}
        hideBack
        onBack={() => goBackOrHome(nav)}
        onDeleted={() => goBackOrHome(nav)}
        onStart={(workout) => nav.navigate('Workout', { workout })}
        cautionRegions={cautionRegions}
      />
    </SafeAreaView>
  );
}

export function PlanRoute() {
  useStore();
  const nav = useAppNavigation();
  useEffect(() => wakeBackend(PLAN_API_URL), []);
  const build = useAppRoute<'Plan'>().params?.build === true;
  return (
    <SafeAreaView style={style} edges={['top', 'bottom']}>
      <TopBar title="Plan" />
      <PlanScreen
        store={getStore()}
        onStart={(session) => nav.navigate('Workout', { session })}
        getProfile={getProfile}
        savePreferences={(patch) => {
          // Rhythm keeps the old sessions-per-week goal for this week and the weeks before.
          if (patch.daysPerWeek !== undefined) noteProfileGoalChange(patch.daysPerWeek);
          return saveProfilePreferences(patch);
        }}
        getAdjustment={getNextWeekAdjustment}
        exerciseCautionRegions={currentCautionRegions()}
        suggest={PLAN_API_URL
          ? (draft, experience) => suggestWeek({ baseUrl: PLAN_API_URL, store: getStore(), draft, experience, today: getStore().todayStr() })
          : undefined}
        aiLimit={PLAN_API_URL ? { left: () => aiUsesLeft(getStore().todayStr()), perWeek: AI_WEEKLY_LIMIT } : undefined}
        openBuilder={build}
        onBuilderOpened={() => nav.setParams({ build: undefined })}
        onTimedPlan={enableDefaultReminderIfUnset}
        onOpenLibrary={() => nav.navigate('Workouts')}
        sessionHasWorkout={(sessionId) => getHistory().some(h => h.sessionId === sessionId)}
      />
    </SafeAreaView>
  );
}
