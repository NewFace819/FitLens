/**
 * "How to" button + sheet with the start and finish illustrations of one exercise (OWNER: Tu).
 * Renders nothing for exercises without a guide, so screens can place it on every exercise.
 */
import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { getExerciseGuide, GUIDE_CREDIT, GUIDE_LICENSE_URL, GUIDE_SOURCE_URL } from '../modules/guides/guides';
import { getExercise } from '../modules/workouts/exercises';
import { Sheet } from './components';
import SafetyNotice from './safety-notice';
import { colors, radius, space, type } from './theme';

export default function ExerciseGuideButton({ exerciseId, testID }: { exerciseId: string; testID?: string }) {
  const [open, setOpen] = useState(false);
  const guide = getExerciseGuide(exerciseId);
  if (!guide) {
    return null;
  }
  const exercise = getExercise(exerciseId);
  const name = exercise?.name ?? exerciseId;
  return (
    <>
      <Pressable
        testID={testID ?? `guide-${exerciseId}`}
        accessibilityRole="button"
        accessibilityLabel={`How to do ${name}`}
        onPress={() => setOpen(true)}
        style={styles.button}>
        <Text style={styles.buttonText}>How to</Text>
      </Pressable>
      <Sheet visible={open} title={name} onClose={() => setOpen(false)}>
        <View style={styles.frames}>
          {[
            { label: '1 · Start', xml: guide.start },
            { label: '2 · Finish', xml: guide.finish },
          ].map(f => (
            <View key={f.label} style={styles.frame} accessible accessibilityLabel={`${name}, ${f.label.slice(4).toLowerCase()} position`}>
              <SvgXml xml={f.xml} width="100%" height={150} color={colors.ink} />
              <Text style={styles.label}>{f.label}</Text>
            </View>
          ))}
        </View>
        {exercise?.muscles.length ? (
          <Text style={type.caption}>Works: {exercise.muscles.join(', ')}</Text>
        ) : null}
        <Text style={type.caption}>Move slowly between the two positions and keep it controlled.</Text>
        <SafetyNotice />
        <Text style={styles.credit} testID="guide-credit">
          {GUIDE_CREDIT}{' '}
          <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(GUIDE_SOURCE_URL)}>
            Source
          </Text>
          {' · '}
          <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(GUIDE_LICENSE_URL)}>
            License
          </Text>
        </Text>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  buttonText: { fontSize: 13, fontWeight: '800', color: colors.accent },
  frames: { flexDirection: 'row', gap: space.sm, marginBottom: space.md },
  frame: { flex: 1, alignItems: 'center', backgroundColor: colors.white, borderRadius: radius.md, padding: space.sm, gap: space.xs },
  label: { fontSize: 13, fontWeight: '800', color: colors.ink },
  credit: { marginTop: space.md, fontSize: 11, color: colors.muted },
  link: { textDecorationLine: 'underline', color: colors.accent },
});
