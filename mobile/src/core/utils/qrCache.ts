import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CachedQr {
  token: string;
  level: 'contact' | 'short_bio' | 'full_resume';
  expiresAt: string;
  userId: string;
}

const KEY = 'bioqr.quickQr';

export async function cacheContactQr(qr: CachedQr): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(qr));
  } catch {
    // best-effort cache
  }
}

export async function getCachedContactQr(userId: string): Promise<CachedQr | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const qr = JSON.parse(raw) as CachedQr;
    if (qr.userId !== userId) return null;
    if (new Date(qr.expiresAt).getTime() <= Date.now()) return null;
    // Only contact tokens are ever cached; drop anything else defensively.
    if (qr.level !== 'contact') return null;
    return qr;
  } catch {
    return null;
  }
}

export async function clearCachedContactQr(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
