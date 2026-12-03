import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ShareRow {
  token: string;
  level: 'contact' | 'short_bio' | 'full_resume';
  expires_at: string;
  view_count: number;
  revoked: boolean;
}

export async function fetchActiveShares(userId: string): Promise<ShareRow[]> {
  const { supabase } = await import('../../core/supabase');
  const { data, error } = await supabase
    .from('share_tokens')
    .select('token,level,expires_at,view_count,revoked')
    .eq('user_id', userId)
    .eq('revoked', false)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []) as ShareRow[];
}

export async function revokeToken(token: string): Promise<void> {
  const { supabase } = await import('../../core/supabase');
  const { error } = await supabase.from('share_tokens').update({ revoked: true }).eq('token', token);
  if (error) throw error;
}

export async function cacheLastLevel(level: string): Promise<void> {
  try {
    await AsyncStorage.setItem('bioqr.lastShareLevel', level);
  } catch {
    // ignore
  }
}

export async function readLastLevel(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem('bioqr.lastShareLevel');
  } catch {
    return null;
  }
}
