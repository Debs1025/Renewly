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
import { signInFormSchema } from '../types/api';
import { useAuth } from './AuthContext';

const RENEWLY_LOGO = require('../../assets/renewly-logo.png') as number;

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

export function SignInPage({ navigation }: Props) {
  const { colors, spacing, fontSize, radius } = useTheme();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setAuthError(null);
    const parsed = signInFormSchema.safeParse({ email, password });

    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email' && !nextErrors.email) {
          nextErrors.email = issue.message;
        }
        if (issue.path[0] === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const result = await signIn(parsed.data.email, parsed.data.password);
    setSubmitting(false);

    if (result.error) {
      setAuthError(result.error);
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
            <Text
              style={[
                styles.brandSubtitle,
                { color: colors.textSecondary, fontSize: fontSize.sm },
              ]}
            >
              Privacy-first deadline guard for subscriptions, prepaid promos, and SIM safety.
            </Text>
          </View>

          <Card style={{ gap: spacing.md }}>
            <Text style={[styles.cardHeading, { color: colors.textPrimary, fontSize: fontSize.lg }]}>
              Sign in to your account
            </Text>

            {authError ? (
              <View
                style={[
                  styles.errorBox,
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
              placeholder="Enter your password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              error={fieldErrors.password}
            />

            <Button
              label="Sign In"
              onPress={() => void handleSubmit()}
              loading={submitting}
              style={{ marginTop: spacing.xs }}
            />
          </Card>

          <View style={[styles.footerRow, { marginTop: spacing.xl }]}>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm }}>
              New to Renewly?
            </Text>
            <Button
              label="Create account"
              variant="ghost"
              compact
              onPress={() => navigation.navigate('SignUp')}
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
    marginBottom: 28,
    gap: 8,
  },
  logoBadge: {
    width: 112,
    height: 112,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    marginBottom: 4,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandSubtitle: {
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  cardHeading: {
    fontWeight: '700',
  },
  errorBox: {
    borderWidth: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
