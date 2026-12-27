import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { PaydaySchedule } from '../types/api';
import { getTodayDateString } from '../utils/formatting';
import { TextField } from './TextField';

const SCHEDULE_MODES: ReadonlyArray<{ type: PaydaySchedule['type']; label: string }> = [
  { type: 'semi_monthly', label: 'Twice / mo' },
  { type: 'monthly', label: 'Monthly' },
  { type: 'weekly', label: 'Weekly' },
  { type: 'every_n_days', label: 'Every N days' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

interface PaydayScheduleEditorProps {
  value: PaydaySchedule;
  onChange: (next: PaydaySchedule) => void;
  error?: string | null;
}

export function PaydayScheduleEditor({ value, onChange, error }: PaydayScheduleEditorProps) {
  const { colors, radius, spacing, fontSize } = useTheme();

  const handleModeSwitch = (type: PaydaySchedule['type']) => {
    if (type === value.type) {
      return;
    }
    switch (type) {
      case 'semi_monthly':
        onChange({ type: 'semi_monthly', days: [15, 30] });
        break;
      case 'monthly':
        onChange({ type: 'monthly', day: 30 });
        break;
      case 'weekly':
        onChange({ type: 'weekly', day_of_week: 5 });
        break;
      case 'every_n_days':
        onChange({
          type: 'every_n_days',
          interval_days: 14,
          anchor_date: getTodayDateString(),
        });
        break;
    }
  };

  const clampDay = (raw: string, fallback: number): number => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.max(1, Math.min(31, parsed));
  };

  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.chipRow}>
        {SCHEDULE_MODES.map((mode) => {
          const active = value.type === mode.type;
          return (
            <Pressable
              key={mode.type}
              onPress={() => handleModeSwitch(mode.type)}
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
                {mode.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {value.type === 'semi_monthly' ? (
        <View style={[styles.twoCol, { gap: spacing.md }]}>
          <TextField
            label="First payday day (1-31)"
            value={String(value.days[0])}
            onChangeText={(text) => {
              const first = text.trim() === '' ? 1 : clampDay(text, value.days[0]);
              onChange({ type: 'semi_monthly', days: [first, value.days[1]] });
            }}
            keyboardType="number-pad"
            containerStyle={styles.col}
          />
          <TextField
            label="Second payday day (1-31)"
            value={String(value.days[1])}
            onChangeText={(text) => {
              const second = text.trim() === '' ? 15 : clampDay(text, value.days[1]);
              onChange({ type: 'semi_monthly', days: [value.days[0], second] });
            }}
            keyboardType="number-pad"
            containerStyle={styles.col}
          />
        </View>
      ) : null}

      {value.type === 'monthly' ? (
        <TextField
          label="Monthly payday day (1-31)"
          value={String(value.day)}
          onChangeText={(text) =>
            onChange({ type: 'monthly', day: text.trim() === '' ? 1 : clampDay(text, value.day) })
          }
          keyboardType="number-pad"
          helperText="Months with fewer days automatically clamp to the month's final day."
        />
      ) : null}

      {value.type === 'weekly' ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
            Payday weekday
          </Text>
          <View style={styles.chipRow}>
            {WEEKDAYS.map((label, dayIdx) => {
              const active = value.day_of_week === dayIdx;
              return (
                <Pressable
                  key={label}
                  onPress={() => onChange({ type: 'weekly', day_of_week: dayIdx })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.surfaceSubtle,
                      borderColor: active ? colors.primary : colors.border,
                      borderRadius: radius.md,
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
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {value.type === 'every_n_days' ? (
        <View style={[styles.twoCol, { gap: spacing.md }]}>
          <TextField
            label="Interval (days, 1-90)"
            value={String(value.interval_days)}
            onChangeText={(text) => {
              const parsed = Number.parseInt(text, 10);
              const clamped = Number.isFinite(parsed) ? Math.max(1, Math.min(90, parsed)) : 14;
              onChange({ ...value, interval_days: clamped });
            }}
            keyboardType="number-pad"
            containerStyle={styles.col}
          />
          <TextField
            label="Anchor date"
            value={value.anchor_date}
            onChangeText={(text) => onChange({ ...value, anchor_date: text })}
            placeholder="YYYY-MM-DD"
            containerStyle={styles.col}
          />
        </View>
      ) : null}

      {error ? (
        <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>{error}</Text>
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
  twoCol: {
    flexDirection: 'row',
  },
  col: {
    flex: 1,
  },
});
