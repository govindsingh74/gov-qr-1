export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  webUrl: (process.env.EXPO_PUBLIC_WEB_URL ?? 'https://bioqr.app').replace(/\/+$/, ''),
  appScheme: 'bioqr',
} as const;

if (!config.supabaseUrl || !config.supabaseAnonKey) {
  // Fail loudly in development so a missing env is never silently broken.
  console.warn('BioQR: EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY are not set.');
}
