import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/core/supabase/client';
import { useAuth } from '@/core/auth/useAuth';
import { buildUrl } from './buildUrl';
import { socialIconMap, type SocialPlatform } from '@/core/utils/social';
import { Button } from '@/core/ui/Button';
import { Input } from '@/core/ui/Input';
import { Skeleton } from '@/core/ui/Skeleton';
import { Toast } from '@/core/ui/Toast';
import { Toggle } from '@/core/ui/Toggle';
import { clearDraft, draftKey, loadDraft, saveDraft } from '@/core/utils/draftStore';

const PLATFORMS: SocialPlatform[] = ['Instagram', 'Facebook', 'X/Twitter', 'LinkedIn', 'YouTube', 'WhatsApp', 'Telegram', 'GitHub', 'Snapchat', 'Website', 'Other'];

interface SocialLink {
  id: string;
  platform: SocialPlatform;
  handle: string;
  visible: boolean;
  sort_order: number;
}

interface SocialDraft { links: SocialLink[]; deletedIds: string[] }

function newId() { return `new-${crypto.randomUUID()}`; }

export default function SocialLinksTab() {
  const { user } = useAuth();
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase.from('social_links').select('id,platform,handle,visible,sort_order').eq('user_id', user.id).order('sort_order').then(({ data, error: fetchError }) => {
      if (fetchError) setError('Could not load your social links.');
      else {
        const draft = loadDraft<SocialDraft>(draftKey(user.id, 'social'));
        if (draft) { setLinks(draft.links); setDeletedIds(draft.deletedIds); }
        else setLinks((data ?? []) as SocialLink[]);
      }
      setLoading(false);
    });
  }, [user]);

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!user || !dirtyRef.current) return;
    saveDraft<SocialDraft>(draftKey(user.id, 'social'), { links, deletedIds });
  }, [links, deletedIds, user]);

  function updateLink(id: string, patch: Partial<SocialLink>) {
    dirtyRef.current = true;
    setLinks((current) => current.map((link) => link.id === id ? { ...link, ...patch } : link));
  }

  function addLink() {
    dirtyRef.current = true;
    setLinks((current) => [...current, { id: newId(), platform: 'Instagram', handle: '', visible: true, sort_order: current.length }]);
  }

  function removeLink(id: string) {
    dirtyRef.current = true;
    setLinks((current) => current.filter((link) => link.id !== id));
    if (!id.startsWith('new-')) setDeletedIds((current) => [...current, id]);
  }

  function moveLink(index: number, direction: -1 | 1) {
    dirtyRef.current = true;
    const target = index + direction;
    if (target < 0 || target >= links.length) return;
    const next = [...links];
    [next[index], next[target]] = [next[target], next[index]];
    setLinks(next.map((link, sort_order) => ({ ...link, sort_order })));
  }

  async function saveLinks() {
    if (!user) return;
    setSaving(true);
    setError('');
    const { error: deleteError } = deletedIds.length > 0 ? await supabase.from('social_links').delete().in('id', deletedIds).eq('user_id', user.id) : { error: null };
    if (deleteError) { setError('Could not save your social links.'); setSaving(false); return; }

    const existing = links.filter((link) => !link.id.startsWith('new-')).map((link) => ({ id: link.id, user_id: user.id, platform: link.platform, handle: link.handle, visible: link.visible, sort_order: link.sort_order }));
    const fresh = links.filter((link) => link.id.startsWith('new-')).map((link) => ({ user_id: user.id, platform: link.platform, handle: link.handle, visible: link.visible, sort_order: link.sort_order }));
    const { error: existingError } = existing.length > 0 ? await supabase.from('social_links').upsert(existing) : { error: null };
    const { error: freshError } = fresh.length > 0 ? await supabase.from('social_links').insert(fresh) : { error: null };
    setSaving(false);
    if (existingError || freshError) {
      setError('Could not save your social links. Please try again.');
    } else {
      setDeletedIds([]);
      dirtyRef.current = false;
      clearDraft(draftKey(user.id, 'social'));
      setToast('Social links saved.');
      window.setTimeout(() => setToast(''), 2600);
      const { data } = await supabase.from('social_links').select('id,platform,handle,visible,sort_order').eq('user_id', user.id).order('sort_order');
      if (data) setLinks(data as SocialLink[]);
    }
  }

  if (loading) return <div className="space-y-4 p-6"><Skeleton className="h-8 w-48" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      {toast && <div className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"><Toast tone="success">{toast}</Toast></div>}
      <div className="mb-6 flex items-end justify-between gap-4"><div><h2 className="font-display text-xl font-bold">Social links</h2><p className="mt-1 text-sm text-black/50">Add the places people can find you.</p></div><Button variant="dark" size="sm" onClick={addLink}><Plus size={14} /> Add social link</Button></div>
      {error && <div className="mb-5"><Toast tone="error">{error}</Toast></div>}
      {links.length === 0 ? <div className="rounded-3xl border border-dashed border-black/20 p-10 text-center"><p className="text-sm text-black/45">No social links yet. Add your first one above.</p></div> : <div className="space-y-3">
        {links.map((link, index) => {
          const Icon = socialIconMap[link.platform] ?? socialIconMap.Other;
          const url = buildUrl(link.platform, link.handle);
          return <div key={link.id} className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-200"><Icon size={16} /></div>
              <select value={link.platform} onChange={(event) => updateLink(link.id, { platform: event.target.value as SocialPlatform })} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-bq-bg px-3 py-2 text-sm font-semibold outline-none focus:border-black focus:ring-4 focus:ring-lime-200">{PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}</select>
              <div className="hidden sm:block"><Toggle label="Visible" checked={link.visible} onChange={(value) => updateLink(link.id, { visible: value })} /></div>
              <button type="button" onClick={() => moveLink(index, -1)} disabled={index === 0} className="rounded-lg p-1.5 text-black/35 hover:bg-black/5 disabled:opacity-20" aria-label="Move up"><ChevronUp size={16} /></button>
              <button type="button" onClick={() => moveLink(index, 1)} disabled={index === links.length - 1} className="rounded-lg p-1.5 text-black/35 hover:bg-black/5 disabled:opacity-20" aria-label="Move down"><ChevronDown size={16} /></button>
              <button type="button" onClick={() => removeLink(link.id)} className="rounded-lg p-1.5 text-black/35 hover:bg-red-50 hover:text-red-500" aria-label="Delete social link"><Trash2 size={15} /></button>
            </div>
            <div className="mt-3 sm:hidden"><Toggle label="Visible on public profile" checked={link.visible} onChange={(value) => updateLink(link.id, { visible: value })} /></div>
            <div className="mt-3"><Input label="Handle" id={`handle-${link.id}`} value={link.handle} onChange={(event) => updateLink(link.id, { handle: event.target.value })} placeholder={link.platform === 'Website' ? 'yoursite.com' : '@username'} />{url && <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center gap-1 text-xs font-medium text-black/40 hover:text-black"><ExternalLink size={12} /> {url}</a>}</div>
          </div>;
        })}
      </div>}
      <div className="mt-6 flex items-center gap-3 border-t border-black/8 pt-5"><Button type="button" size="lg" onClick={saveLinks} disabled={saving}>{saving ? 'Saving…' : 'Save social links'}</Button><span className="text-xs text-black/40">Changes stay local until you save.</span></div>
    </div>
  );
}
