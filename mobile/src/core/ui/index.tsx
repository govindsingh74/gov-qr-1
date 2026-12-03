import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';

type Variant = 'primary' | 'dark' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}

export function Button({ label, onPress, variant = 'primary', disabled, loading, style }: ButtonProps) {
  const t = useTheme();
  const backgrounds: Record<Variant, string> = {
    primary: t.colors.accent,
    dark: t.isDark ? t.colors.surface : t.colors.text,
    ghost: 'transparent',
    danger: t.colors.danger,
  };
  const foregrounds: Record<Variant, string> = {
    primary: t.colors.accentText,
    dark: t.isDark ? t.colors.text : '#ffffff',
    ghost: t.colors.text,
    danger: '#ffffff',
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: backgrounds[variant],
          opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1,
          minHeight: 56,
          borderRadius: t.radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: t.spacing.lg,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: t.colors.border,
        },
        style,
      ]}
    >
      {loading
        ? <ActivityIndicator color={foregrounds[variant]} />
        : <Text style={{ color: foregrounds[variant], fontWeight: '700', fontSize: 16 }}>{label}</Text>}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.colors.surface, borderColor: t.colors.border }, style]}>
      {children}
    </View>
  );
}

export function Screen({ children, scroll = true }: { children?: React.ReactNode; scroll?: boolean }) {
  const t = useTheme();
  if (!scroll) {
    return <View style={[styles.screen, { backgroundColor: t.colors.background }]}>{children}</View>;
  }
  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={[styles.screen, { paddingBottom: t.spacing.xl }]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Toast({ message, tone = 'error' }: { message: string; tone?: 'error' | 'success' }) {
  const t = useTheme();
  if (!message) return null;
  return (
    <View style={[styles.toast, { backgroundColor: tone === 'error' ? t.colors.danger : t.colors.success }]}>
      <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>{message}</Text>
    </View>
  );
}

export function Loader() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.background }}>
      <ActivityIndicator size="large" color={t.colors.text} />
    </View>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={[styles.title, { color: t.colors.text }]}>{children}</Text>;
}

export function Body({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={[styles.body, { color: t.colors.textMuted }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  screen: {
    padding: 20,
    gap: 16,
  },
  toast: {
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
});
