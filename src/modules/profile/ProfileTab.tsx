import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Copy, ImagePlus, UserRound } from 'lucide-react';
import { supabase } from '@/core/supabase/client';
import { useAuth } from '@/core/auth/useAuth';
import { Button } from '@/core/ui/Button';
import { Input } from '@/core/ui/Input';
import { Skeleton } from '@/core/ui/Skeleton';
import { Toast } from '@/core/ui/Toast';
import { Toggle } from '@/core/ui/Toggle';
import { clearDraft, draftKey, loadDraft, saveDraft } from '@/core/utils/draftStore';

interface ProfileRow {
  full_name: string | null;
  phone: string | null;
  email: string | null;
  headline: string | null;
  about: string | null;
  business_name: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  date_of_birth: string | null;
  photo_url: string | null;
  public_id: string | null;
  visibility: {
    phone: boolean;
    email: boolean;
    address: boolean;
    date_of_birth: boolean;
    education: boolean;
    experience: boolean;
  };
}

const DEFAULT_VISIBILITY = {
  phone: true,
  email: true,
  address: false,
  date_of_birth: false,
  education: true,
  experience: true,
};

const PROFILE_FIELDS: (keyof ProfileRow)[] = [
  'full_name', 'headline', 'about', 'phone', 'email', 'date_of_birth',
  'business_name', 'website', 'address', 'city', 'country', 'photo_url',
];

function cropImageToSquare(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const source = URL.createObjectURL(file);
    image.onload = () => {
      const size = Math.min(image.naturalWidth, image.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 800;
      const context = canvas.getContext('2d');
      if (!context) {
        URL.revokeObjectURL(source);
        reject(new Error('Could not prepare image'));
        return;
      }
      context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2, size, size, 0, 0, 800, 800);
      URL.revokeObjectURL(source);
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not prepare image')), 'image/jpeg', 0.86);
    };
    image.onerror = () => {
      URL.revokeObjectURL(source);
      reject(new Error('Could not read image'));
    };
    image.src = source;
  });
}

export default function ProfileTab() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('full_name,phone,email,headline,about,business_name,website,address,city,country,date_of_birth,photo_url,public_id,visibility')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error: fetchError }) => {
        if (fetchError || !data) {
          setError('Could not load your profile. Please refresh and try again.');
        } else {
          const fetched: ProfileRow = {
            full_name: data.full_name ?? null,
            phone: data.phone ?? null,
            email: data.email ?? null,
            headline: data.headline ?? null,
            about: data.about ?? null,
            business_name: data.business_name ?? null,
            website: data.website ?? null,
            address: data.address ?? null,
            city: data.city ?? null,
            country: data.country ?? null,
            date_of_birth: data.date_of_birth ?? null,
            photo_url: data.photo_url ?? null,
            public_id: data.public_id ?? null,
            visibility: (data.visibility as ProfileRow['visibility']) ?? DEFAULT_VISIBILITY,
          };
          const draft = loadDraft<ProfileRow>(draftKey(user.id, 'profile'));
          setProfile(draft ?? fetched);
        }
        setLoading(false);
      });
  }, [user]);

  const completion = useMemo(() => {
    if (!profile) return 0;
    const complete = PROFILE_FIELDS.filter((field) => Boolean(profile[field])).length;
    return Math.round((complete / PROFILE_FIELDS.length) * 100);
  }, [profile]);

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!profile || !user || !dirtyRef.current) return;
    saveDraft(draftKey(user.id, 'profile'), profile);
  }, [profile, user]);

  function setField<K extends keyof ProfileRow>(field: K, value: ProfileRow[K]) {
    dirtyRef.current = true;
    setProfile((current) => current ? { ...current, [field]: value } : current);
  }

  function setVisibility(field: keyof typeof DEFAULT_VISIBILITY, value: boolean) {
    dirtyRef.current = true;
    setProfile((current) => current ? { ...current, visibility: { ...current.visibility, [field]: value } } : current);
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('Images must be 2 MB or smaller.'); return; }
    if (!user) return;

    setUploading(true);
    setError('');
    try {
      const cropped = await cropImageToSquare(file);
      const path = `${user.id}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, cropped, { contentType: 'image/jpeg', upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      setField('photo_url', data.publicUrl);
      setToast('Photo uploaded. Save your profile to keep it.');
    } catch {
      setError('Could not upload that image. Please try another one.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!profile || !user) return;
    setSaving(true);
    setError('');
    const { error: saveError } = await supabase
      .from('profiles')
      .update({
        full_name: profile.full_name,
        phone: profile.phone,
        email: profile.email,
        headline: profile.headline,
        about: profile.about,
        business_name: profile.business_name,
        website: profile.website,
        address: profile.address,
        city: profile.city,
        country: profile.country,
        date_of_birth: profile.date_of_birth || null,
        photo_url: profile.photo_url,
        visibility: profile.visibility,
      })
      .eq('user_id', user.id);
    setSaving(false);
    if (saveError) setError('Could not save your profile. Please try again.');
    else {
      dirtyRef.current = false;
      clearDraft(draftKey(user.id, 'profile'));
      setToast('Profile saved successfully.');
      window.setTimeout(() => setToast(''), 2600);
    }
  }

  async function copyLink() {
    if (!profile?.public_id) return;
    await navigator.clipboard.writeText(`${window.location.origin}/p/${profile.public_id}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return <div className="space-y-4 p-6"><Skeleton className="h-8 w-48" /><Skeleton className="h-20 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-24 w-full" /></div>;
  }

  if (!profile) return <div className="p-6"><Toast tone="error">{error}</Toast></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      {toast && <div className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"><Toast tone="success">{toast}</Toast></div>}

      <div className="mb-6 rounded-2xl border border-black/10 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-2 flex items-end justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-black/40">Profile completion</p><p className="mt-1 font-display text-2xl font-bold">{completion}%</p></div>
          <p className="text-right text-xs text-black/45">{completion === 100 ? 'Ready to share' : 'Add a little more to make it shine'}</p>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-black/8"><div className="h-full rounded-full bg-lime-400 transition-all duration-500" style={{ width: `${completion}%` }} /></div>
      </div>

      {profile.public_id && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-lime-300 bg-lime-50 px-4 py-3 sm:px-5">
          <div className="min-w-0"><p className="mb-0.5 text-[10px] font-bold uppercase tracking-widest text-black/45">Your public link</p><p className="truncate text-sm font-medium">{window.location.origin}/p/{profile.public_id}</p></div>
          <button type="button" onClick={copyLink} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bq-dark text-lime-300 hover:bg-black" aria-label="Copy public link">{copied ? <Check size={16} /> : <Copy size={16} />}</button>
        </div>
      )}

      {error && <div className="mb-5"><Toast tone="error">{error}</Toast></div>}

      <form onSubmit={handleSave} className="space-y-7">
        <section>
          <div className="mb-4 flex items-end justify-between"><div><h2 className="font-display text-xl font-bold">Basic info</h2><p className="mt-1 text-sm text-black/50">The essentials people see first.</p></div></div>
          <div className="mb-5 flex flex-col items-start gap-3 rounded-2xl border border-black/10 bg-white p-4 sm:flex-row sm:items-center">
            {profile.photo_url ? <img src={profile.photo_url} alt="Profile preview" className="h-20 w-20 rounded-2xl object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-bq-dark text-lime-300"><UserRound size={28} /></div>}
            <div><p className="text-sm font-semibold">Profile photo</p><p className="mt-1 text-xs text-black/45">Square JPG or PNG, max 2 MB.</p><label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white transition hover:bg-black/80"><ImagePlus size={14} />{uploading ? 'Uploading…' : 'Choose photo'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={handlePhotoChange} disabled={uploading} /></label></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Full name" id="full_name" value={profile.full_name ?? ''} onChange={(event) => setField('full_name', event.target.value)} placeholder="Jane Doe" />
            <Input label="Headline" id="headline" value={profile.headline ?? ''} onChange={(event) => setField('headline', event.target.value)} placeholder="Designer, builder, thinker" />
            <div><Input label="Phone" id="phone" type="tel" value={profile.phone ?? ''} onChange={(event) => setField('phone', event.target.value)} placeholder="+1 555 000 0000" /><div className="mt-2"><Toggle label="Show on public profile" checked={profile.visibility.phone} onChange={(value) => setVisibility('phone', value)} /></div></div>
            <div><Input label="Email" id="email" type="email" value={profile.email ?? ''} onChange={(event) => setField('email', event.target.value)} placeholder="you@example.com" /><div className="mt-2"><Toggle label="Show on public profile" checked={profile.visibility.email} onChange={(value) => setVisibility('email', value)} /></div></div>
            <div><Input label="Date of birth" id="date_of_birth" type="date" value={profile.date_of_birth ?? ''} onChange={(event) => setField('date_of_birth', event.target.value)} /><div className="mt-2"><Toggle label="Show on public profile" checked={profile.visibility.date_of_birth} onChange={(value) => setVisibility('date_of_birth', value)} /></div></div>
            <Input label="Business name" id="business_name" value={profile.business_name ?? ''} onChange={(event) => setField('business_name', event.target.value)} placeholder="Acme Studio" />
            <Input label="Website" id="website" type="url" value={profile.website ?? ''} onChange={(event) => setField('website', event.target.value)} placeholder="https://yoursite.com" />
            <Input label="City" id="city" value={profile.city ?? ''} onChange={(event) => setField('city', event.target.value)} placeholder="New York" />
            <Input label="Country" id="country" value={profile.country ?? ''} onChange={(event) => setField('country', event.target.value)} placeholder="United States" />
          </div>
          <div className="mt-4"><label className="mb-2 block text-sm font-semibold text-black/80">Address</label><textarea rows={2} value={profile.address ?? ''} onChange={(event) => setField('address', event.target.value)} placeholder="123 Main St, Suite 4" className="w-full resize-none rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-black/30 focus:border-black focus:ring-4 focus:ring-lime-200" /><div className="mt-2"><Toggle label="Show on public profile" checked={profile.visibility.address} onChange={(value) => setVisibility('address', value)} /></div></div>
          <div className="mt-4"><label className="mb-2 block text-sm font-semibold text-black/80">About</label><textarea rows={5} value={profile.about ?? ''} onChange={(event) => setField('about', event.target.value)} placeholder="A short bio about yourself…" className="w-full resize-none rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm leading-relaxed outline-none transition placeholder:text-black/30 focus:border-black focus:ring-4 focus:ring-lime-200" /></div>
        </section>

        <div className="flex items-center gap-3 border-t border-black/8 pt-5"><Button type="submit" size="lg" disabled={saving || uploading}>{saving ? 'Saving…' : 'Save profile'}</Button><span className="text-xs text-black/40">Your link updates instantly after saving.</span></div>
      </form>
    </div>
  );
}
