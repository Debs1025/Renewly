import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { REMINDER_OFFSET_PRESETS, formatReminderOffset } from '../utils/formatting';

interface ReminderOffsetsPickerProps {
  selectedOffsets: number[];
  onChange: (nextOffsets: number[]) => void;
  label?: string;
  helperText?: string;
}

export function ReminderOffsetsPicker({
  selectedOffsets,
  onChange,
  label = 'Reminder lead times',
  helperText,
}: ReminderOffsetsPickerProps) {
  const { colors, radius, spacing, fontSize } = useTheme();

  const toggleOffset = (minutes: number) => {
    const exists = selectedOffsets.includes(minutes);
    const next = exists
      ? selectedOffsets.filter((item) => item !== minutes)
      : [...selectedOffsets, minutes].sort((a, b) => b - a);
    onChange(next);
  };

  // Preserve any custom server-stored offsets not in the preset list so users can toggle them too.
  const allOptions = [
    ...REMINDER_OFFSET_PRESETS,
    ...selectedOffsets
      .filter((minutes) => !REMINDER_OFFSET_PRESETS.some((preset) => preset.minutes === minutes))
      .map((minutes) => ({ minutes, label: formatReminderOffset(minutes) })),
  ];

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
        {label}
      </Text>
      <View style={styles.chipRow}>
        {allOptions.map((option) => {
          const active = selectedOffsets.includes(option.minutes);
          return (
            <Pressable
              key={option.minutes}
              onPress={() => toggleOffset(option.minutes)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.primarySoft : colors.surfaceSubtle,
                  borderColor: active ? colors.primary : colors.border,
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? colors.primaryText : colors.textSecondary,
                  fontSize: fontSize.xs,
                  fontWeight: '600',
                }}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {helperText ? (
        <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 16 }}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
  },
});
