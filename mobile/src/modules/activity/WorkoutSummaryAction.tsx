import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Squircle } from './WorkoutCards';

export function WorkoutSummaryAction({
  icon,
  decoration,
  label,
  accessibilityLabel,
  accessibilityValue,
  disabled,
  onPress,
}: {
  icon: ReactNode;
  decoration?: ReactNode;
  label: string;
  accessibilityLabel: string;
  accessibilityValue?: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Squircle fill="#F0F0ED" profile="target" corner={25}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={
          accessibilityValue ? { text: accessibilityValue } : undefined
        }
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <Text style={styles.label}>{label}</Text>
        <View style={styles.icon} pointerEvents="none">
          {icon}
        </View>
        {decoration}
      </Pressable>
    </Squircle>
  );
}

const styles = StyleSheet.create({
  action: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 18,
    paddingRight: 15,
    paddingVertical: 6,
    gap: 7,
  },
  pressed: { opacity: 0.72 },
  icon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flexShrink: 1,
    color: '#282D29',
    fontFamily: 'SFProText-Medium',
    fontSize: 14,
    includeFontPadding: false,
  },
});
