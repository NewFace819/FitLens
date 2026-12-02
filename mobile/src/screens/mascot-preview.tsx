import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { goBackOrHome, useAppNavigation } from '../navigation';
import { MASCOT_FACES, type MascotMood } from '../ui/mascot-expression-data';
import { Mascot, type MascotContext } from '../ui/Mascot';
import { Button, Chip, Screen, TopBar } from '../ui/components';
import { colors, radius, space, type } from '../ui/theme';

export default function MascotPreviewScreen() {
  const nav = useAppNavigation();
  const allMoods = Object.keys(MASCOT_FACES) as MascotMood[];

  const [selectedMood, setSelectedMood] = useState<MascotMood>('content');
  const [selectedContext, setSelectedContext] = useState<MascotContext>('home');
  const [replayKey, setReplayKey] = useState(0);

  const activeFace = MASCOT_FACES[selectedMood] || MASCOT_FACES.happy;

  const handleReplay = () => {
    setReplayKey((k) => k + 1);
  };

  return (
    <Screen
      footer={
        <Button
          title="Back"
          variant="secondary"
          onPress={() => goBackOrHome(nav)}
        />
      }
    >
      <TopBar title="Mascot preview" />

      {/* Hero stage displaying selected expression and atmospheric glow */}
      <View style={styles.stage}>
        <Mascot
          mood={selectedMood}
          size={160}
          context={selectedContext}
          replayTrigger={replayKey}
          showGlow
          animated
        />

        <View style={styles.captionArea}>
          <Text style={type.h2}>{activeFace.label}</Text>
          <Text style={type.caption}>{activeFace.description}</Text>
          <Text style={[type.eyebrow, { marginTop: space.xs, color: colors.accent }]}>
            {activeFace.context}
          </Text>
        </View>

        {/* Controls: Replay button and Context toggle */}
        <View style={styles.controlsRow}>
          <Button
            title="Replay"
            variant="secondary"
            onPress={handleReplay}
            style={styles.replayBtn}
          />
          <View style={styles.contextToggle}>
            <Chip
              label="Home"
              selected={selectedContext === 'home'}
              onPress={() => setSelectedContext('home')}
            />
            <Chip
              label="Check-in"
              selected={selectedContext === 'check-in'}
              onPress={() => setSelectedContext('check-in')}
            />
          </View>
        </View>
      </View>

      <Text style={[type.eyebrow, { marginTop: space.lg, marginBottom: space.sm }]}>
        All expressions ({allMoods.length})
      </Text>

      {/* Grid of expressions */}
      <View style={styles.grid}>
        {allMoods.map((moodKey) => {
          const item = MASCOT_FACES[moodKey];
          const isSelected = moodKey === selectedMood;
          return (
            <Pressable
              key={moodKey}
              accessibilityRole="button"
              accessibilityLabel={`${item.label} expression`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelectedMood(moodKey)}
              style={({ pressed }) => [
                styles.card,
                isSelected && styles.cardSelected,
                pressed && styles.cardPressed,
              ]}
            >
              {/* Thumbnail must remain static: animated={false} */}
              <View style={styles.thumbWrap}>
                <Mascot
                  mood={moodKey}
                  size={56}
                  showGlow={false}
                  animated={false}
                />
              </View>
              <Text
                style={[
                  type.h3,
                  styles.cardTitle,
                  isSelected && styles.cardTitleSelected,
                ]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
              <Text style={[type.caption, styles.cardSub]} numberOfLines={2}>
                {item.context}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.xl,
    paddingHorizontal: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginVertical: space.md,
  },
  captionArea: {
    alignItems: 'center',
    marginTop: space.lg,
    marginBottom: space.md,
    gap: space.xs,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: space.md,
    marginTop: space.sm,
    gap: space.md,
  },
  replayBtn: {
    minHeight: 40,
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
  },
  contextToggle: {
    flexDirection: 'row',
    gap: space.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    paddingBottom: space.xl,
  },
  card: {
    width: '47%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  cardPressed: {
    opacity: 0.85,
  },
  thumbWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    marginBottom: space.sm,
  },
  cardTitle: {
    fontSize: 15,
  },
  cardTitleSelected: {
    color: colors.accent,
  },
  cardSub: {
    fontSize: 11,
    marginTop: 2,
    color: colors.muted,
  },
});
