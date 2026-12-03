import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../../core/supabase';
import { config } from '../../core/config';
import { useTheme } from '../../core/theme';
import { Body, Button, Card, Screen, Title, Toast } from '../../core/ui';

function openWeb(url: string) {
  Linking.openURL(url).catch(() => {});
}

function friendlyError(message: string): string {
  if (/invalid login/i.test(message)) return 'Wrong email or password. Please try again.';
  if (/rate limit/i.test(message)) return 'Too many attempts. Please wait a minute and try again.';
  return message || 'Something went wrong. Please try again.';
}

export function LoginScreen() {
  const t = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (authError) setError(friendlyError(authError.message));
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError('Enter your email first, then tap Forgot password.');
      return;
    }
    setLoading(true);
    setError('');
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${config.webUrl}/reset-password`,
    });
    setLoading(false);
    if (resetError) {
      setError(friendlyError(resetError.message));
    } else {
      setNotice('Check your email for a link to set a new password.');
    }
  }

  return (
    <Screen>
      <View style={{ marginTop: 48, gap: 8 }}>
        <Title>Welcome back</Title>
        <Body>Sign in to show your QR anywhere.</Body>
      </View>

      <Card>
        <View style={{ gap: 14 }}>
          <View>
            <Text style={[styles.label, { color: t.colors.text }]}>Email</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              inputMode="email"
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={t.colors.textMuted}
              style={[styles.input, { borderColor: t.colors.border, color: t.colors.text }]}
              value={email}
            />
          </View>
          <View>
            <Text style={[styles.label, { color: t.colors.text }]}>Password</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                autoCapitalize="none"
                autoComplete="password"
                onChangeText={setPassword}
                placeholder="Your password"
                placeholderTextColor={t.colors.textMuted}
                secureTextEntry={!showPassword}
                style={[styles.input, { flex: 1, borderColor: t.colors.border, color: t.colors.text }]}
                value={password}
              />
              <Pressable onPress={() => setShowPassword((s) => !s)} accessibilityRole="button">
                <Text style={{ color: t.colors.textMuted, fontWeight: '600', fontSize: 13 }}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>
          </View>

          <Toast message={error} tone="error" />
          <Toast message={notice} tone="success" />

          <Button label="Log in" loading={loading} onPress={handleLogin} />
          <Button label="Forgot password?" onPress={handleForgotPassword} variant="ghost" />
        </View>
      </Card>

      <Body>Don&apos;t have an account? Accounts are created on our website.</Body>
      <Button label="Create one on our website" onPress={() => openWeb(`${config.webUrl}/signup`)} variant="dark" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
  },
});
