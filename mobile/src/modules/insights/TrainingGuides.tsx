import React, { memo, useMemo, useState } from 'react';
import {
  Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { insightsRounded, insightsText } from './insights-fonts';
import { TRAINING_GUIDE_ICONS } from './training-guide-icons';
import { TRAINING_GUIDES, type TrainingGuide } from './training-guides';

const GuideIcon = memo(function GuideIcon({ guide, prominent = false }: {
  guide: TrainingGuide;
  prominent?: boolean;
}) {
  const boxSize = prominent ? 72 : 48;
  const iconSize = prominent ? 52 : 34;
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.icon, { width: boxSize, height: boxSize, backgroundColor: guide.tint }]}
    >
      <SvgXml xml={TRAINING_GUIDE_ICONS[guide.id]} width={iconSize} height={iconSize} />
    </View>
  );
});

function GuideReader({ guide, onClose }: { guide: TrainingGuide; onClose: () => void }) {
  const reducedMotion = useReducedMotion();
  const entry = useMemo(() => reducedMotion ? undefined : FadeInDown.duration(220).withInitialValues({
    opacity: 0,
    transform: [{ translateY: 18 }],
  }), [reducedMotion]);

  return (
    <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.shade]}
          importantForAccessibility="no"
          accessible={false}
          onPress={onClose}
        />
        <Animated.View
          entering={entry}
          accessibilityViewIsModal
          style={styles.panel}
        >
          <SafeAreaView edges={['bottom']} style={styles.reader}>
            <View style={styles.toolbar}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close training guide"
                onPress={onClose}
                style={({ pressed }) => [styles.close, pressed && styles.pressed]}
              >
                <Svg width={18} height={18} viewBox="0 0 18 18" aria-hidden>
                  <Path d="M5 5l8 8m0-8-8 8" stroke="#27362D" strokeWidth={1.8} strokeLinecap="round" />
                </Svg>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.readerBody} showsVerticalScrollIndicator={false}>
              <GuideIcon guide={guide} prominent />
              <Text accessibilityRole="header" style={styles.readerTitle}>{guide.title}</Text>
              <Text style={styles.readerSummary}>{guide.summary}</Text>
              {guide.sections.map(section => (
                <View key={section.title} style={styles.paragraph}>
                  <Text accessibilityRole="header" style={styles.subheading}>{section.title}</Text>
                  <Text style={styles.body}>{section.text}</Text>
                </View>
              ))}
              <View style={styles.takeaway}>
                <Text accessibilityRole="header" style={styles.subheading}>Takeaway</Text>
                <Text style={styles.body}>{guide.takeaway}</Text>
              </View>
              <View style={styles.paragraph}>
                <Text accessibilityRole="header" style={styles.subheading}>Sources</Text>
                {guide.sources.map(source => (
                  <Pressable
                    key={source.url}
                    accessibilityRole="link"
                    accessibilityHint="Opens in your browser"
                    onPress={() => {
                      Linking.openURL(source.url).catch(() =>
                        Alert.alert('Could not open the source', 'Please try opening the link again.'));
                    }}
                    style={styles.source}
                  >
                    <Text style={styles.sourceLabel}>{source.label}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function TrainingGuides() {
  const [selected, setSelected] = useState<TrainingGuide | null>(null);

  return (
    <>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Training Guides</Text>
        <View style={styles.rows}>
          {TRAINING_GUIDES.map(guide => (
            <Pressable
              key={guide.id}
              accessibilityRole="button"
              accessibilityLabel={guide.title}
              accessibilityHint={guide.summary}
              onPress={() => setSelected(guide)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <GuideIcon guide={guide} />
              <View style={styles.copy}>
                <Text style={styles.title}>{guide.title}</Text>
                <Text style={styles.summary}>{guide.summary}</Text>
              </View>
              <Svg width={14} height={18} viewBox="0 0 14 18" aria-hidden>
                <Path d="m5 4 5 5-5 5" fill="none" stroke="#58685C" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
          ))}
        </View>
      </View>
      {selected && <GuideReader guide={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

const styles = StyleSheet.create({
  section: { marginHorizontal: 20, gap: 11 },
  sectionTitle: { ...insightsRounded('semibold'), color: '#27362D', fontSize: 16.5, letterSpacing: 0.3 },
  rows: { gap: 8 },
  row: { backgroundColor: '#FCFCF8', borderRadius: 17, padding: 10, gap: 12, flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  copy: { flex: 1, gap: 3 },
  title: { ...insightsText('semibold'), color: '#29362D', fontSize: 15 },
  summary: { ...insightsText('regular'), color: '#536259', fontSize: 12.5 },
  pressed: { opacity: 0.76 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  shade: { backgroundColor: 'rgba(21, 35, 28, 0.36)' },
  panel: { height: '90%', borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FBFCF8', overflow: 'hidden' },
  reader: { flex: 1 },
  toolbar: { alignItems: 'flex-end', paddingTop: 9, paddingHorizontal: 14 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#EDF1E9', alignItems: 'center', justifyContent: 'center' },
  readerBody: { gap: 14, paddingHorizontal: 24, paddingBottom: 30 },
  readerTitle: { ...insightsRounded('bold'), fontSize: 32, color: '#22342A' },
  readerSummary: { ...insightsText('medium'), fontSize: 16, lineHeight: 23, color: '#4C6256', marginBottom: 6 },
  paragraph: { gap: 6 },
  subheading: { ...insightsText('semibold'), fontSize: 16, color: '#27382F' },
  body: { ...insightsText('regular'), fontSize: 15, lineHeight: 23, color: '#425349' },
  takeaway: { padding: 14, gap: 6, borderRadius: 16, backgroundColor: '#E9F0E5' },
  source: { minHeight: 44, justifyContent: 'center' },
  sourceLabel: { ...insightsText('medium'), fontSize: 13, lineHeight: 19, color: '#266348', textDecorationLine: 'underline' },
});
