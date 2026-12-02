import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, weekStartOf, WEEKDAY_SHORT, type DateKey } from '../../shared/dates';
import { insightsText } from './insights-fonts';
import { formatFocusRangeLabel, shiftFocusAnchor } from './training-focus-model';

const WEEKS = [0, 1, 2, 3, 4, 5] as const;
const ACCENT = '#385A49';

export function TrainingFocusDatePicker({
  value,
  today,
  onSelect,
  onClose,
}: {
  value: DateKey;
  today: DateKey;
  onSelect: (value: DateKey) => void;
  onClose: () => void;
}) {
  const [monthStart, setMonthStart] = useState(() => `${value.slice(0, 7)}-01`);
  const monthKey = monthStart.slice(0, 7);
  const gridStart = weekStartOf(monthStart);

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View accessibilityViewIsModal style={styles.panel}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>
              {formatFocusRangeLabel(monthStart, 'month')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous calendar month"
              onPress={() => setMonthStart((day) => shiftFocusAnchor(day, 'month', -1))}
              style={styles.action}
            >
              <Text style={styles.chevron}>‹</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next calendar month"
              onPress={() => setMonthStart((day) => shiftFocusAnchor(day, 'month', 1))}
              style={styles.action}
            >
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </View>
          <View style={styles.week}>
            {WEEKDAY_SHORT.map((weekday) => (
              <Text key={weekday} style={styles.weekday}>{weekday}</Text>
            ))}
          </View>
          {WEEKS.map((week) => (
            <View key={week} style={styles.week}>
              {WEEKDAY_SHORT.map((_, weekday) => {
                const date = addDays(gridStart, week * 7 + weekday);
                if (!date.startsWith(monthKey)) return <View key={date} style={styles.day} />;
                const selected = date === value;
                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    accessibilityLabel={`Pick date ${date}`}
                    accessibilityState={{ selected }}
                    onPress={() => onSelect(date)}
                    style={styles.day}
                  >
                    <View style={[styles.dayMark, selected && styles.selectedDay]}>
                      <Text style={[
                        styles.dayText,
                        date === today && styles.todayText,
                        selected && styles.selectedText,
                      ]}>
                        {Number(date.slice(8))}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={styles.footer}>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.action}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => onSelect(today)} style={styles.action}>
              <Text style={styles.todayText}>Today</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(15,25,20,0.22)',
  },
  panel: {
    width: '100%',
    maxWidth: 360,
    padding: 14,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { ...insightsText('semibold'), flex: 1, fontSize: 17, color: '#1C1C1E' },
  action: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  chevron: { fontSize: 28, lineHeight: 30, color: ACCENT },
  week: { flexDirection: 'row' },
  weekday: { ...insightsText('semibold'), flex: 1, textAlign: 'center', fontSize: 11, color: '#606C64' },
  day: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dayMark: { minWidth: 34, minHeight: 34, padding: 4, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayText: { ...insightsText('regular'), fontSize: 16, color: '#1C1C1E' },
  selectedDay: { backgroundColor: ACCENT },
  selectedText: { color: '#FFFFFF' },
  todayText: { ...insightsText('semibold'), color: ACCENT },
  footer: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#DDE5E0' },
  cancelText: { ...insightsText('semibold'), color: '#606C64' },
});
