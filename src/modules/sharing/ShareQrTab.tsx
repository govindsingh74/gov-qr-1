import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, Eye, Link2Off, QrCode, RefreshCw, Share2 } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { supabase } from '@/core/supabase/client';
import { useAuth } from '@/core/auth/useAuth';
import { Button } from '@/core/ui/Button';
import { Modal } from '@/core/ui/Modal';
import { Skeleton } from '@/core/ui/Skeleton';
import { Toast } from '@/core/ui/Toast';
import { DashboardSlot } from '@/core/ui/dashboardSlots';

type ShareLevel = 'contact' | 'short_bio' | 'full_resume';

interface ShareTokenRow {
  token: string;
  level: ShareLevel;
  created_at: string;
  expires_at: string;
  view_count: number;
  revoked: boolean;
}

// Matches the server-side maximum in the create_share_token function (10 years),
// so links effectively stay live until the user revokes or replaces them.
const PERMANENT_TTL_MINUTES = 5256000;

const LEVEL_OPTIONS: { value: ShareLevel; label: string; description: string }[] = [
  {
    value: 'contact',
    label: 'Contact only',
    description: 'Name, photo and phone number — nothing else.',
  },
  {
    value: 'short_bio',
    label: 'Short bio',
    description: 'Contact details plus headline, about, location and links.',
  },
  {
    value: 'full_resume',
    label: 'Full resume',
    description: 'Everything above plus education and work experience.',
  },
];

const LEVEL_LABELS: Record<ShareLevel, string> = {
  contact: 'Contact',
  short_bio: 'Short bio',
  full_resume: 'Full resume',
};

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  } catch {
    return iso;
  }
}

function hashString(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0;
  }
  return String(hash);
}

export default function ShareQrTab() {
  const { user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedLevel, setSelectedLevel] = useState<ShareLevel>('contact');
  const [tokens, setTokens] = useState<ShareTokenRow[]>([]);
  const [activeToken, setActiveToken] = useState<{ token: string; expiresAt: string; level: ShareLevel } | null>(null);
  const [viewToken, setViewToken] = useState<ShareTokenRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [qrFingerprint, setQrFingerprint] = useState<string | null>(null);
  const [currentFingerprint, setCurrentFingerprint] = useState<string | null>(null);

  const computeFingerprint = useCallback(async (userId: string): Promise<string> => {
    const [profileRes, socialRes, educationRes, experienceRes] = await Promise.all([
      supabase.from('profiles').select('full_name,headline,about,business_name,website,address,city,country,phone,email,date_of_birth,photo_url,visibility,is_active').eq('user_id', userId).maybeSingle(),
      supabase.from('social_links').select('platform,handle,visible,sort_order').eq('user_id', userId).order('sort_order'),
      supabase.from('education').select('level,institution,board_or_university,field_of_study,year_of_passing,grade_or_percentage,sort_order').eq('user_id', userId).order('sort_order'),
      supabase.from('work_experience').select('company,role,location,start_date,end_date,is_current,description,sort_order').eq('user_id', userId).order('sort_order'),
    ]);
    const payload = JSON.stringify([
      profileRes.data ?? null,
      socialRes.data ?? [],
      educationRes.data ?? [],
      experienceRes.data ?? [],
    ]);
    return hashString(payload);
  }, []);

  // Load existing tokens and the current data fingerprint.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data: rows, error: fetchError } = await supabase
        .from('share_tokens')
        .select('token,level,created_at,expires_at,view_count,revoked')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (cancelled) return;
      if (fetchError) setError('Could not load your active shares.');
      else setTokens((rows ?? []) as ShareTokenRow[]);

      const fingerprint = await computeFingerprint(user.id);
      if (cancelled) return;
      setCurrentFingerprint(fingerprint);
      // Restore the most recent active share so the QR and its "data changed"
      // prompt survive a page refresh.
      const latest = (rows ?? []).find((row) => !row.revoked && new Date(row.expires_at).getTime() > Date.now());
      if (latest) {
        setActiveToken({ token: latest.token, expiresAt: latest.expires_at, level: latest.level });
        setQrFingerprint(fingerprint);
        setSelectedLevel(latest.level);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, computeFingerprint]);

  // Watch for data changes after a QR exists so we can prompt for a fresh one.
  useEffect(() => {
    if (!user || !activeToken) return;
    const interval = window.setInterval(async () => {
      if (!user) return;
      const fingerprint = await computeFingerprint(user.id);
      setCurrentFingerprint(fingerprint);
    }, 15000);
    return () => window.clearInterval(interval);
  }, [user, activeToken, computeFingerprint]);

  // The stale-QR prompt applies to the token currently displayed.
  const activeRow = useMemo(() => {
    if (!activeToken) return null;
    return (
      tokens.find((row) => row.token === activeToken.token) ?? {
        token: activeToken.token,
        level: activeToken.level,
        created_at: new Date().toISOString(),
        expires_at: activeToken.expiresAt,
        view_count: 0,
        revoked: false,
      }
    );
  }, [activeToken, tokens]);

  const displayToken = useMemo(() => {
    return tokens.find((row) => row.level === selectedLevel && !row.revoked && new Date(row.expires_at).getTime() > Date.now()) ?? null;
  }, [tokens, selectedLevel]);

  const shownToken = displayToken;
  const canvasKey = shownToken?.token ?? 'none';

  // The stale-QR prompt applies to the token currently displayed.
  const staleQr = Boolean(shownToken && qrFingerprint !== null && currentFingerprint !== null && currentFingerprint !== qrFingerprint);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  }

  async function generate() {
    if (!user || generating) return;
    setGenerating(true);
    setError('');
    const { data: result, error: rpcError } = await supabase.rpc('create_share_token', {
      p_level: selectedLevel,
      p_ttl_minutes: PERMANENT_TTL_MINUTES,
    });
    if (rpcError || !result) {
      setGenerating(false);
      setError('Could not create the share link. Please try again.');
      return;
    }
    const payload = result as { token: string; expires_at: string };
    const fingerprint = await computeFingerprint(user.id);
    setCurrentFingerprint(fingerprint);
    setQrFingerprint(fingerprint);
    setActiveToken({ token: payload.token, expiresAt: payload.expires_at, level: selectedLevel });
    setGenerating(false);
    setCopied(false);
    showToast('Share link ready. It stays live until you revoke it.');
    setTokens((prev) => [
      {
        token: payload.token,
        level: selectedLevel,
        created_at: new Date().toISOString(),
        expires_at: payload.expires_at,
        view_count: 0,
        revoked: false,
      },
      ...prev,
    ]);
  }

  async function copyLink() {
    if (!shownToken) return;
    await navigator.clipboard.writeText(`${window.location.origin}/s/${shownToken.token}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function downloadQr() {
    const canvas = canvasRef.current;
    if (!canvas || !shownToken) return;
    const link = document.createElement('a');
    link.download = `bioqr-share-${shownToken.token.slice(0, 8)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  async function revoke(token: string) {
    setTokens((prev) => prev.filter((row) => row.token !== token));
    if (activeToken?.token === token) {
      setActiveToken(null);
      setQrFingerprint(null);
    }
    const { error: revokeError } = await supabase
      .from('share_tokens')
      .update({ revoked: true })
      .eq('token', token);
    if (revokeError) {
      setError('Could not revoke that share. Please try again.');
      supabase
        .from('share_tokens')
        .select('token,level,created_at,expires_at,view_count,revoked')
        .eq('user_id', user?.id ?? '')
        .order('created_at', { ascending: false })
        .then(({ data: rows }) => setTokens((rows ?? []) as ShareTokenRow[]));
    } else {
      showToast('Share revoked.');
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2">
          <Toast tone="success">{toast}</Toast>
        </div>
      )}

      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-black/35">Always-on sharing</p>
        <h2 className="font-display text-2xl font-bold">Share your biodata</h2>
        <p className="mt-1 text-sm text-black/50">
          Create a QR link that shows only what you choose. It stays live until you revoke it or replace it.
        </p>
      </div>

      {error && (
        <div className="mb-5">
          <Toast tone="error">{error}</Toast>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {LEVEL_OPTIONS.map((option) => {
          const selected = option.value === selectedLevel;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setSelectedLevel(option.value)}
              aria-pressed={selected}
              className={`rounded-3xl border-2 p-5 text-left transition-all ${
                selected
                  ? 'border-black bg-white shadow-[4px_4px_0_0_#c9f03d]'
                  : 'border-black/10 bg-white/60 hover:border-black/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold">{option.label}</span>
                {selected && <Check size={16} />}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-black/50">{option.description}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        <Button type="button" variant="primary" onClick={generate} disabled={generating}>
          <QrCode size={16} /> {generating ? 'Creating…' : 'Generate QR'}
        </Button>
      </div>

      {activeToken && staleQr && shownToken && (
        <div className="mt-6 rounded-3xl border-2 border-amber-300 bg-amber-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <p className="font-display text-base font-bold">Your details changed since this QR was made</p>
              <p className="mt-1 text-sm leading-relaxed text-black/60">
                Anyone scanning the current QR still sees the old information. Generate an updated QR so scanners get
                your latest data, then share the new one.
              </p>
              <div className="mt-4">
                <Button type="button" variant="primary" size="sm" onClick={generate} disabled={generating}>
                  <RefreshCw size={14} className={generating ? 'animate-spin' : ''} />
                  {generating ? 'Updating…' : 'Generate updated QR'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {shownToken && (
        <div className="mt-8 grid gap-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:grid-cols-[220px_1fr] sm:items-center sm:p-8">
          <div className="flex justify-center rounded-2xl bg-bq-bg p-4">
            <QRCodeCanvas
              key={canvasKey}
              ref={canvasRef}
              value={`${window.location.origin}/s/${shownToken.token}`}
              size={190}
              bgColor="#f5f6e9"
              fgColor="#0d0d0d"
            />
          </div>
          <div>
            <div className="mb-4 flex items-center gap-2">
              <Share2 size={16} className="text-black/40" />
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-black/35">
                {LEVEL_LABELS[shownToken.level] ?? 'Share'} share
              </span>
            </div>
            <p className="font-display text-xl font-bold">Always active</p>
            <p className="mt-1 text-xs text-black/45">
              Works until you revoke it or generate a new QR. Created {formatDateTime(shownToken.created_at)}.
            </p>
            <div className="mt-3 break-all rounded-xl bg-bq-bg px-3 py-2 text-xs font-medium text-black/60">
              {`${window.location.origin}/s/${shownToken.token}`}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" variant="dark" size="sm" onClick={copyLink}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy link'}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={downloadQr}>
                <Download size={14} /> Download PNG
              </Button>
              <a
                href={`/s/${shownToken.token}`}
                className="inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold text-black/55 hover:bg-black/5 hover:text-black"
              >
                <Share2 size={14} /> Open
              </a>
            </div>
          </div>
        </div>
      )}

      <section className="mt-10">
        <h3 className="mb-3 font-display text-lg font-bold">Your share links</h3>
        {tokens.length === 0 ? (
          <div className="rounded-3xl border border-black/10 bg-white p-6 text-center text-sm text-black/45">
            No share links yet. Generate one above to get started.
          </div>
        ) : (
          <ul className="space-y-3">
            {tokens.map((row) => {
              const expired = new Date(row.expires_at).getTime() <= Date.now();
              return (
                <li
                  key={row.token}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm"
                >
                  <span className="rounded-full bg-bq-bg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-black/60">
                    {LEVEL_LABELS[row.level] ?? row.level}
                  </span>
                  <span className="text-xs text-black/50">Created {formatDateTime(row.created_at)}</span>
                  {!expired && !row.revoked && (
                    <span className="text-xs font-semibold text-lime-700">Active</span>
                  )}
                  <span className="text-xs text-black/50">{row.view_count} views</span>
                  <span className="ml-auto flex items-center gap-1">
                    {!expired && !row.revoked && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-1 text-xs"
                        onClick={() => setViewToken(row)}
                      >
                        <Eye size={13} /> View QR
                      </Button>
                    )}
                    {!expired && !row.revoked && (
                      <Button type="button" variant="ghost" size="sm" className="gap-1 text-xs" onClick={() => revoke(row.token)}>
                        <Link2Off size={13} /> Revoke
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Modal open={viewToken !== null} title={`${LEVEL_LABELS[viewToken?.level ?? 'contact']} QR`} onClose={() => setViewToken(null)}>
        {viewToken && (
          <div className="space-y-4">
            <div className="flex justify-center rounded-2xl bg-bq-bg p-6">
              <QRCodeCanvas value={`${window.location.origin}/s/${viewToken.token}`} size={220} bgColor="#f5f6e9" fgColor="#0d0d0d" />
            </div>
            <p className="break-all text-center text-xs font-medium text-black/60">
              {`${window.location.origin}/s/${viewToken.token}`}
            </p>
            <div className="flex justify-center gap-2">
              <Button type="button" variant="dark" size="sm" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/s/${viewToken.token}`)}>
                <Copy size={14} /> Copy link
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <DashboardSlot id="share-qr-below" />
    </div>
  );
}
