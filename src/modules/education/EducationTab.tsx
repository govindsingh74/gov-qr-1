import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/core/supabase/client';
import { useAuth } from '@/core/auth/useAuth';
import { Button } from '@/core/ui/Button';
import { Input } from '@/core/ui/Input';
import { Skeleton } from '@/core/ui/Skeleton';
import { Toast } from '@/core/ui/Toast';
import { clearDraft, draftKey, loadDraft, saveDraft } from '@/core/utils/draftStore';

const LEVELS = ['10th', '12th', 'Diploma', 'Graduation', 'Post-Graduation', 'PhD', 'Other'];

interface EducationRow {
  id: string;
  level: string;
  institution: string;
  board_or_university: string | null;
  field_of_study: string | null;
  year_of_passing: number | null;
  grade_or_percentage: string | null;
  sort_order: number;
}

interface EducationDraft { items: EducationRow[]; deletedIds: string[] }

function newId() { return `new-${crypto.randomUUID()}`; }

export default function EducationTab() {
  const { user } = useAuth();
  const [items, setItems] = useState<EducationRow[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase.from('education').select('id,level,institution,board_or_university,field_of_study,year_of_passing,grade_or_percentage,sort_order').eq('user_id', user.id).order('sort_order').then(({ data, error: fetchError }) => {
      if (fetchError) setError('Could not load education entries.');
      else {
        const draft = loadDraft<EducationDraft>(draftKey(user.id, 'education'));
        if (draft) { setItems(draft.items); setDeletedIds(draft.deletedIds); }
        else setItems((data ?? []) as EducationRow[]);
      }
      setLoading(false);
    });
  }, [user]);

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!user || !dirtyRef.current) return;
    saveDraft<EducationDraft>(draftKey(user.id, 'education'), { items, deletedIds });
  }, [items, deletedIds, user]);

  function updateItem(id: string, patch: Partial<EducationRow>) {
    dirtyRef.current = true;
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }
  function addItem() {
    dirtyRef.current = true;
    setItems((current) => [...current, { id: newId(), level: 'Graduation', institution: '', board_or_university: null, field_of_study: null, year_of_passing: null, grade_or_percentage: null, sort_order: current.length }]);
  }
  function removeItem(id: string) {
    dirtyRef.current = true;
    setItems((current) => current.filter((item) => item.id !== id)); if (!id.startsWith('new-')) setDeletedIds((current) => [...current, id]);
  }
  function moveItem(index: number, direction: -1 | 1) {
    dirtyRef.current = true;
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items]; [next[index], next[target]] = [next[target], next[index]];
    setItems(next.map((item, sort_order) => ({ ...item, sort_order })));
  }

  async function saveItems() {
    if (!user) return;
    setSaving(true); setError('');
    const { error: deleteError } = deletedIds.length > 0 ? await supabase.from('education').delete().in('id', deletedIds).eq('user_id', user.id) : { error: null };
    if (deleteError) { setError('Could not save education entries.'); setSaving(false); return; }
    const existing = items.filter((item) => !item.id.startsWith('new-')).map((item) => ({ id: item.id, user_id: user.id, level: item.level, institution: item.institution, board_or_university: item.board_or_university, field_of_study: item.field_of_study, year_of_passing: item.year_of_passing, grade_or_percentage: item.grade_or_percentage, sort_order: item.sort_order }));
    const fresh = items.filter((item) => item.id.startsWith('new-')).map((item) => ({ user_id: user.id, level: item.level, institution: item.institution, board_or_university: item.board_or_university, field_of_study: item.field_of_study, year_of_passing: item.year_of_passing, grade_or_percentage: item.grade_or_percentage, sort_order: item.sort_order }));
    const { error: existingError } = existing.length > 0 ? await supabase.from('education').upsert(existing) : { error: null };
    const { error: freshError } = fresh.length > 0 ? await supabase.from('education').insert(fresh) : { error: null };
    setSaving(false);
    if (existingError || freshError) setError('Could not save education entries. Please try again.');
    else {
      setDeletedIds([]); dirtyRef.current = false; clearDraft(draftKey(user.id, 'education')); setToast('Education saved.'); window.setTimeout(() => setToast(''), 2600);
      const { data } = await supabase.from('education').select('id,level,institution,board_or_university,field_of_study,year_of_passing,grade_or_percentage,sort_order').eq('user_id', user.id).order('sort_order');
      if (data) setItems(data as EducationRow[]);
    }
  }

  if (loading) return <div className="space-y-4 p-6"><Skeleton className="h-8 w-48" /><Skeleton className="h-32 w-full" /><Skeleton className="h-32 w-full" /></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      {toast && <div className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2"><Toast tone="success">{toast}</Toast></div>}
      <div className="mb-6 flex items-end justify-between gap-4"><div><h2 className="font-display text-xl font-bold">Education</h2><p className="mt-1 text-sm text-black/50">Add schools, degrees and qualifications.</p></div><Button variant="dark" size="sm" onClick={addItem}><Plus size={14} /> Add more</Button></div>
      {error && <div className="mb-5"><Toast tone="error">{error}</Toast></div>}
      {items.length === 0 ? <div className="rounded-3xl border border-dashed border-black/20 p-10 text-center"><p className="text-sm text-black/45">No education entries yet. Add one above.</p></div> : <div className="space-y-4">
        {items.map((item, index) => <div key={item.id} className="rounded-2xl border border-black/10 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2"><select value={item.level} onChange={(event) => updateItem(item.id, { level: event.target.value })} className="rounded-xl border border-black/10 bg-bq-bg px-3 py-2 text-sm font-semibold outline-none focus:border-black focus:ring-4 focus:ring-lime-200">{LEVELS.map((level) => <option key={level}>{level}</option>)}</select><div className="flex items-center gap-1"><button type="button" onClick={() => moveItem(index, -1)} disabled={index === 0} className="rounded-lg p-1.5 text-black/35 hover:bg-black/5 disabled:opacity-20" aria-label="Move up"><ChevronUp size={16} /></button><button type="button" onClick={() => moveItem(index, 1)} disabled={index === items.length - 1} className="rounded-lg p-1.5 text-black/35 hover:bg-black/5 disabled:opacity-20" aria-label="Move down"><ChevronDown size={16} /></button><button type="button" onClick={() => removeItem(item.id)} className="rounded-lg p-1.5 text-black/35 hover:bg-red-50 hover:text-red-500" aria-label="Delete education entry"><Trash2 size={15} /></button></div></div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Input label="Institution" id={`institution-${item.id}`} value={item.institution} onChange={(event) => updateItem(item.id, { institution: event.target.value })} placeholder="University / school name" /><Input label="Board / university" id={`board-${item.id}`} value={item.board_or_university ?? ''} onChange={(event) => updateItem(item.id, { board_or_university: event.target.value || null })} placeholder="e.g. CBSE, MIT" /><Input label="Field of study" id={`field-${item.id}`} value={item.field_of_study ?? ''} onChange={(event) => updateItem(item.id, { field_of_study: event.target.value || null })} placeholder="Computer Science" /><Input label="Year of passing" id={`year-${item.id}`} type="number" min={1900} max={2099} value={item.year_of_passing ?? ''} onChange={(event) => updateItem(item.id, { year_of_passing: event.target.value ? Number(event.target.value) : null })} placeholder="2023" /><Input label="Grade / percentage" id={`grade-${item.id}`} value={item.grade_or_percentage ?? ''} onChange={(event) => updateItem(item.id, { grade_or_percentage: event.target.value || null })} placeholder="8.5 CGPA / 85%" /></div>
        </div>)}
      </div>}
      <div className="mt-6 flex items-center gap-3 border-t border-black/8 pt-5"><Button type="button" size="lg" onClick={saveItems} disabled={saving}>{saving ? 'Saving…' : 'Save education'}</Button><span className="text-xs text-black/40">Changes stay local until you save.</span></div>
    </div>
  );
}
