import { useColorScheme } from 'react-native';

export const theme = {
  lime: '#c9f03d',
  limeDark: '#a4cc1e',
  dark: '#0d0d0d',
  white: '#ffffff',
  error: '#dc2626',
  success: '#16a34a',
} as const;

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return {
    isDark,
    colors: {
      background: isDark ? '#121212' : '#f5f6e9',
      surface: isDark ? '#1e1e1e' : '#ffffff',
      surfaceMuted: isDark ? '#2a2a2a' : '#eeeeE0',
      text: isDark ? '#f2f2f2' : '#0d0d0d',
      textMuted: isDark ? '#a0a0a0' : '#555555',
      border: isDark ? '#3a3a3a' : '#00000018',
      accent: theme.lime,
      accentText: theme.dark,
      danger: theme.error,
      success: theme.success,
    },
    spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const,
    radius: { sm: 10, md: 16, lg: 24, full: 999 } as const,
  };
}

export type AppTheme = ReturnType<typeof useTheme>;
