import React, { useState } from 'react';
import { ScrollView, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions } from '@react-navigation/native';
import { useAppNavigation, useAppRoute, goBackOrHome } from '../navigation';
import { LiveCamera } from '../modules/camera/LiveCamera';
import { CAMERA_EXERCISES } from '../modules/camera/exercise-profiles';
import { Button } from '../modules/home/primitives';
export default function CameraScreen() {
  const nav = useAppNavigation();
  const { params } = useAppRoute<'Camera'>();
  const [choosing, setChoosing] = useState(false);
  const routes = nav.getState().routes;
  const fromWorkout = routes[routes.length - 2]?.name === 'Workout';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#faf7ed' }}>
      <ScrollView>
        {!fromWorkout && (
          <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 8 }}>
            <Button
              quiet
              label={
                choosing ? 'Close exercise list' : 'Choose camera exercise'
              }
              onPress={() => setChoosing(value => !value)}
            />
            {choosing && (
              <>
                <Text style={{ color: '#63735d' }}>
                  Changing exercise starts a new count.
                </Text>
                {CAMERA_EXERCISES.map(ex => (
                  <Button
                    key={ex.id}
                    label={ex.name}
                    onPress={() => {
                      nav.setParams({ exerciseId: ex.catalogId });
                      setChoosing(false);
                    }}
                  />
                ))}
              </>
            )}
          </View>
        )}
        <LiveCamera
          key={params?.exerciseId ?? 'squat'}
          exerciseId={params?.exerciseId ?? 'squat'}
          targetReps={params?.targetReps}
          onBack={() => goBackOrHome(nav)}
          onFinish={reps => {
            const routes = nav.getState().routes;
            const previous = routes[routes.length - 2];
            if (previous?.name === 'Workout')
              nav.dispatch({
                ...CommonActions.setParams({ cameraReps: reps }),
                source: previous.key,
              });
            goBackOrHome(nav);
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
