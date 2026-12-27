import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';

export interface PickerOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface PickerSheetProps {
  label: string;
  placeholder?: string;
  selectedValue: string | null;
  options: PickerOption[];
  onSelect: (value: string | null) => void;
  allowClear?: boolean;
  clearLabel?: string;
  searchable?: boolean;
  error?: string | null;
  helperText?: string;
}

export function PickerSheet({
  label,
  placeholder = 'Select an option',
  selectedValue,
  options,
  onSelect,
  allowClear = false,
  clearLabel = 'None',
  searchable = false,
  error,
  helperText,
}: PickerSheetProps) {
  const { colors, radius, spacing, fontSize } = useTheme();
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === selectedValue) ?? null,
    [options, selectedValue],
  );

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return options;
    }
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(trimmed) ||
        (opt.subtitle?.toLowerCase().includes(trimmed) ?? false),
    );
  }, [options, query]);

  const handleClose = () => {
    setVisible(false);
    setQuery('');
  };

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.textPrimary, fontSize: fontSize.sm }]}>
        {label}
      </Text>
      <Pressable
        onPress={() => setVisible(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: colors.inputBackground,
            borderColor: error ? colors.status.urgent.icon : colors.inputBorder,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.md,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.triggerContent}>
          <Text
            numberOfLines={1}
            style={{
              color: selectedOption ? colors.textPrimary : colors.inputPlaceholder,
              fontSize: fontSize.md,
              fontWeight: selectedOption ? '500' : '400',
            }}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </Text>
          {selectedOption?.subtitle ? (
            <Text
              numberOfLines={1}
              style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}
            >
              {selectedOption.subtitle}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>

      {error ? (
        <Text style={[styles.meta, { color: colors.status.urgent.text, fontSize: fontSize.xs }]}>
          {error}
        </Text>
      ) : helperText ? (
        <Text style={[styles.meta, { color: colors.textMuted, fontSize: fontSize.xs }]}>
          {helperText}
        </Text>
      ) : null}

      <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
        <View style={[styles.backdrop, { backgroundColor: colors.overlayBackdrop }]}>
          <Pressable style={styles.backdropDismiss} onPress={handleClose} />
          <SafeAreaView
            edges={['bottom']}
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.xl,
                borderTopRightRadius: radius.xl,
              },
            ]}
          >
            <View
              style={[
                styles.sheetHeader,
                {
                  borderBottomColor: colors.divider,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md,
                },
              ]}
            >
              <Text style={[styles.sheetTitle, { color: colors.textPrimary, fontSize: fontSize.lg }]}>
                {label}
              </Text>
              <Pressable onPress={handleClose} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            {searchable ? (
              <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search..."
                  placeholderTextColor={colors.inputPlaceholder}
                  style={[
                    styles.searchInput,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      color: colors.textPrimary,
                      fontSize: fontSize.md,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm + 2,
                    },
                  ]}
                />
              </View>
            ) : null}

            <FlatList
              data={filteredOptions}
              keyExtractor={(item) => item.value}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: spacing.md }}
              ListHeaderComponent={
                allowClear ? (
                  <Pressable
                    onPress={() => {
                      onSelect(null);
                      handleClose();
                    }}
                    style={[
                      styles.optionRow,
                      {
                        borderRadius: radius.md,
                        backgroundColor:
                          selectedValue === null ? colors.primarySoft : 'transparent',
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.md,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selectedValue === null ? colors.primaryText : colors.textSecondary,
                        fontSize: fontSize.md,
                        fontWeight: selectedValue === null ? '600' : '400',
                      }}
                    >
                      {clearLabel}
                    </Text>
                    {selectedValue === null ? (
                      <Ionicons name="checkmark" size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                ) : undefined
              }
              ListEmptyComponent={
                <Text
                  style={{
                    color: colors.textMuted,
                    textAlign: 'center',
                    paddingVertical: spacing.xl,
                    fontSize: fontSize.sm,
                  }}
                >
                  No matching options
                </Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.value === selectedValue;
                return (
                  <Pressable
                    onPress={() => {
                      onSelect(item.value);
                      handleClose();
                    }}
                    style={[
                      styles.optionRow,
                      {
                        borderRadius: radius.md,
                        backgroundColor: isSelected ? colors.primarySoft : 'transparent',
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.md,
                      },
                    ]}
                  >
                    <View style={styles.optionTextGroup}>
                      <Text
                        style={{
                          color: isSelected ? colors.primaryText : colors.textPrimary,
                          fontSize: fontSize.md,
                          fontWeight: isSelected ? '600' : '500',
                        }}
                      >
                        {item.label}
                      </Text>
                      {item.subtitle ? (
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: fontSize.xs,
                            marginTop: 2,
                          }}
                        >
                          {item.subtitle}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <Ionicons name="checkmark" size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontWeight: '600',
  },
  trigger: {
    borderWidth: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  triggerContent: {
    flex: 1,
  },
  meta: {
    lineHeight: 16,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '75%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  sheetTitle: {
    fontWeight: '700',
  },
  searchInput: {
    borderWidth: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionTextGroup: {
    flex: 1,
  },
});
