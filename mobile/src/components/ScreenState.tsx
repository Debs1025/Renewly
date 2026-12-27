import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { Button } from './Button';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  const { colors, fontSize, spacing } = useTheme();
  return (
    <View style={[styles.centerContainer, { padding: spacing.xxl }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={{ color: colors.textSecondary, fontSize: fontSize.md, marginTop: spacing.md }}>
        {message}
      </Text>
    </View>
  );
}

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const { colors, radius, spacing, fontSize } = useTheme();

  return (
    <View style={[styles.centerContainer, { padding: spacing.xxl }]}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: colors.primarySoft, borderRadius: radius.pill },
        ]}
      >
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Text
        style={[
          styles.title,
          { color: colors.textPrimary, fontSize: fontSize.lg, marginTop: spacing.md },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.description,
          { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: spacing.sm },
        ]}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          style={{ marginTop: spacing.lg, minWidth: 180 }}
        />
      ) : null}
    </View>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry: () => void;
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: ErrorStateProps) {
  const { colors, radius, spacing, fontSize } = useTheme();

  return (
    <View style={[styles.centerContainer, { padding: spacing.xxl }]}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: colors.status.urgent.background, borderRadius: radius.pill },
        ]}
      >
        <Ionicons name="cloud-offline-outline" size={28} color={colors.status.urgent.icon} />
      </View>
      <Text
        style={[
          styles.title,
          { color: colors.textPrimary, fontSize: fontSize.lg, marginTop: spacing.md },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.description,
          { color: colors.textSecondary, fontSize: fontSize.sm, marginTop: spacing.sm },
        ]}
      >
        {message}
      </Text>
      <Button
        label="Retry"
        icon="refresh"
        onPress={onRetry}
        style={{ marginTop: spacing.lg, minWidth: 150 }}
      />
    </View>
  );
}

interface OfflineRetryBannerProps {
  message: string;
  onRetry: () => void;
}

export function OfflineRetryBanner({ message, onRetry }: OfflineRetryBannerProps) {
  const { colors, radius, spacing, fontSize } = useTheme();

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: colors.status.urgent.background,
          borderColor: colors.status.urgent.border,
          borderRadius: radius.md,
          padding: spacing.md,
        },
      ]}
    >
      <Ionicons name="alert-circle-outline" size={18} color={colors.status.urgent.icon} />
      <Text
        style={[
          styles.bannerText,
          { color: colors.status.urgent.text, fontSize: fontSize.xs },
        ]}
      >
        {message}
      </Text>
      <Pressable onPress={onRetry} hitSlop={8}>
        <Text
          style={{
            color: colors.status.urgent.text,
            fontSize: fontSize.xs,
            fontWeight: '700',
            textDecorationLine: 'underline',
          }}
        >
          Retry
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    lineHeight: 17,
  },
});
