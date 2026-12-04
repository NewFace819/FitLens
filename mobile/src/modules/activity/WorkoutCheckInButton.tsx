import React, { useCallback, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { WorkoutGlyph } from './WorkoutCards';
import { WorkoutSummaryAction } from './WorkoutSummaryAction';
import { WorkoutCheckInBorder } from './WorkoutCheckInBorder';

const ink = '#38473D';
const accent = '#3D7F57';

// Only one live workout can reach the summary at a time.
let promptedWorkout: string | undefined;

export function WorkoutCheckInButton({
  workoutId,
  uri,
  busy,
  inView,
  preview,
  replayKey = 0,
  onCapture,
}: {
  workoutId: string;
  uri?: string;
  busy: boolean;
  inView: boolean;
  preview?: boolean;
  replayKey?: number;
  onCapture: () => void;
}) {
  const [showPhoto, setShowPhoto] = useState(false);
  const reduced = useReducedMotion();
  const photoOpacity = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const [canPrompt] = useState(() => preview || promptedWorkout !== workoutId);
  const [dismissedLap, setDismissedLap] = useState<number | null>(null);
  const markPrompted = useCallback(() => {
    if (!preview) promptedWorkout = workoutId;
  }, [preview, workoutId]);

  function open() {
    setDismissedLap(replayKey);
    if (uri) setShowPhoto(true);
    else onCapture();
  }

  return (
    <>
      <WorkoutSummaryAction
        label={uri ? 'Photo' : 'Check In'}
        accessibilityLabel={uri ? 'View check-in photo' : 'Take check-in photo'}
        disabled={busy}
        onPress={open}
        decoration={
          canPrompt && inView && !uri && dismissedLap !== replayKey ? (
            <WorkoutCheckInBorder
              key={replayKey}
              reduced={reduced}
              onStart={markPrompted}
            />
          ) : undefined
        }
        icon={
          <View style={styles.face} pointerEvents="none">
            <WorkoutGlyph name="camera" size={19} color="#596497" />
            {uri && (
              <Animated.Image
                key={uri}
                source={{ uri }}
                style={[styles.thumbnail, { opacity: photoOpacity }]}
                onLoadStart={() => photoOpacity.setValue(reduced ? 1 : 0)}
                onLoad={() =>
                  Animated.timing(photoOpacity, {
                    toValue: 1,
                    duration: reduced ? 0 : 180,
                    useNativeDriver: true,
                  }).start()
                }
                resizeMode="cover"
              />
            )}
          </View>
        }
      />
      {showPhoto && uri && (
        <Modal
          visible
          animationType="fade"
          onRequestClose={() => setShowPhoto(false)}
        >
          <SafeAreaView style={styles.viewer} accessibilityViewIsModal>
            <View style={styles.viewerBar}>
              <Pressable
                onPress={() => setShowPhoto(false)}
                accessibilityRole="button"
                accessibilityLabel="Close check-in photo"
                style={styles.viewerClose}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
              <Text accessibilityRole="header" style={styles.viewerTitle}>
                Check-in Photo
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retake check-in photo"
                onPress={onCapture}
                disabled={busy}
                style={styles.viewerAction}
              >
                <Text style={styles.retakeText}>Retake</Text>
              </Pressable>
            </View>
            <Image
              source={{ uri }}
              style={styles.fullPhoto}
              resizeMode="contain"
              accessibilityLabel="Workout check-in photo"
            />
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  face: {
    width: 24,
    height: 24,
    borderRadius: 7,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnail: { position: 'absolute', width: '100%', height: '100%' },
  viewer: { flex: 1, backgroundColor: '#FAFAF8' },
  viewerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 64,
    paddingHorizontal: 16,
  },
  viewerClose: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDEFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: ink, fontSize: 28, includeFontPadding: false },
  viewerTitle: {
    flex: 1,
    textAlign: 'center',
    color: ink,
    fontFamily: 'SFProDisplay-Semibold',
    fontSize: 18,
  },
  viewerAction: {
    minWidth: 54,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  retakeText: { color: accent, fontFamily: 'SFProText-Semibold', fontSize: 14 },
  fullPhoto: { flex: 1, width: '100%', backgroundColor: '#EDEFE9' },
});
