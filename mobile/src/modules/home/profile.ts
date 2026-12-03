export interface ProfileSummary {
  full_name: string | null;
  photo_url: string | null;
}

export async function fetchOwnProfile(userId: string): Promise<ProfileSummary | null> {
  const { supabase } = await import('../supabase');
  const { data } = await supabase
    .from('profiles')
    .select('full_name,photo_url')
    .eq('user_id', userId)
    .maybeSingle();
  return (data as ProfileSummary | null) ?? null;
}
