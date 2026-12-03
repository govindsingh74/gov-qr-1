import { supabase } from '../../core/supabase';

export type ShareLevel = 'contact' | 'short_bio' | 'full_resume';

export interface SharedProfile {
  level: ShareLevel | null;
  full_name: string | null;
  photo_url: string | null;
  phone: string | null;
  email: string | null;
  headline: string | null;
  about: string | null;
  city: string | null;
  country: string | null;
  address: string | null;
  business_name: string | null;
  website: string | null;
  date_of_birth: string | null;
  social_links: { platform: string; handle: string; url: string | null }[];
  education: { level: string; institution: string; field_of_study: string | null; year_of_passing: number | null; grade_or_percentage: string | null }[];
  experience: { company: string; role: string; location: string | null; start_date: string | null; end_date: string | null; is_current: boolean; description: string | null }[];
  expires_at?: string | null;
}

async function callRpc<T>(name: string, args: Record<string, unknown>): Promise<T | null> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw error;
  return (Array.isArray(data) ? data[0] : data) as T | null;
}

export function fetchSharedProfile(token: string): Promise<SharedProfile | null> {
  return callRpc<SharedProfile>('get_shared_profile', { p_token: token });
}

export function fetchPublicProfile(publicId: string): Promise<SharedProfile | null> {
  return callRpc<SharedProfile>('get_public_profile', { p_public_id: publicId });
}

export function levelLabel(level: string | null): string {
  if (level === 'contact') return 'Contact';
  if (level === 'short_bio') return 'Short bio';
  if (level === 'full_resume') return 'Full resume';
  return 'Profile';
}
