import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AuthStackParamList } from '../AppNavigator';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TextField } from '../components/TextField';
import { lightColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { signUpFormSchema } from '../types/api';
import { useAuth } from './AuthContext';

const RENEWLY_LOGO = require('../../assets/renewly-logo.png') as number;

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export function SignUpPage({ navigation }: Props) {
  const { colors, spacing, fontSize, radius } = useTheme();
  const { signUp } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setAuthError(null);
    setInfoMessage(null);

    const parsed = signUpFormSchema.safeParse({ email, password, confirmPassword });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string; confirmPassword?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message;
        if (key === 'password' && !nextErrors.password) nextErrors.password = issue.message;
        if (key === 'confirmPassword' && !nextErrors.confirmPassword) {
          nextErrors.confirmPassword = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const result = await signUp(parsed.data.email, parsed.data.password);
    setSubmitting(false);

    if (result.error) {
      setAuthError(result.error);
      return;
    }

    if (result.requiresEmailConfirmation) {
      setInfoMessage(
        'Check your inbox to confirm your email address, then return here to sign in.',
      );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { padding: spacing.xl }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandBlock}>
            <View
              style={[
                styles.logoBadge,
                {
                  backgroundColor: lightColors.surfaceElevated,
                  borderColor: colors.border,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Image source={RENEWLY_LOGO} style={styles.logoImage} resizeMode="contain" />
            </View>
            <Text style={[styles.brandTitle, { color: colors.textPrimary, fontSize: fontSize.xl }]}>
              Create your account
            </Text>
            <Text
              style={[
                styles.brandSubtitle,
                { color: colors.textSecondary, fontSize: fontSize.sm },
              ]}
            >
              No bank logins or SMS scraping. Track every auto-renew and prepaid clock privately.
            </Text>
          </View>

          <Card style={{ gap: spacing.md }}>
            {authError ? (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.status.urgent.background,
                    borderColor: colors.status.urgent.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                  },
                ]}
              >
                <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>
                  {authError}
                </Text>
              </View>
            ) : null}

            {infoMessage ? (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: colors.status.manualExpiry.background,
                    borderColor: colors.status.manualExpiry.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                  },
                ]}
              >
                <Text style={{ color: colors.status.manualExpiry.text, fontSize: fontSize.xs }}>
                  {infoMessage}
                </Text>
              </View>
            ) : null}

            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              error={fieldErrors.email}
            />

            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              secureTextEntry
              autoCapitalize="none"
              textContentType="newPassword"
              error={fieldErrors.password}
            />

            <TextField
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter your password"
              secureTextEntry
              autoCapitalize="none"
              textContentType="newPassword"
              error={fieldErrors.confirmPassword}
            />

            <Button
              label="Create Account"
              onPress={() => void handleSubmit()}
              loading={submitting}
              style={{ marginTop: spacing.xs }}
            />
          </Card>

          <View style={[styles.footerRow, { marginTop: spacing.xl }]}>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm }}>
              Already have an account?
            </Text>
            <Button
              label="Sign in"
              variant="ghost"
              compact
              onPress={() => navigation.goBack()}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 24,
    gap: 8,
  },
  logoBadge: {
    width: 96,
    height: 96,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    marginBottom: 4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 310,
  },
  noticeBox: {
    borderWidth: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
