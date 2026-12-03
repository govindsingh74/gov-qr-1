import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Apple,
  Check,
  Copy,
  Download,
  QrCode,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { supabase } from '@/core/supabase/client';
import { Button } from '@/core/ui/Button';

interface AppRelease {
  version_name: string;
  version_code: number;
  apk_url: string;
  file_size_mb: number | null;
  sha256: string | null;
  changelog: string | null;
  created_at: string;
}

type DeviceKind = 'android' | 'ios' | 'desktop';

function detectDevice(): DeviceKind {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua) || (/mac/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

const INSTALL_STEPS = [
  'Tap the Download for Android button above.',
  'Open the downloaded file from your notifications or Downloads folder.',
  'If asked, allow "Install unknown apps" for your browser.',
  'If Play Protect warns you, tap "More details" then "Install anyway".',
];

const HOW_IT_WORKS = [
  {
    title: 'Create profile on website',
    text: 'Build your biodata here on the BioQR website — details, links, education and work.',
  },
  {
    title: 'Install the app',
    text: 'Get the Android app and sign in. Your profile syncs automatically.',
  },
  {
    title: 'Share with QR',
    text: 'Show your QR even without internet. Scanners always see your latest data.',
  },
];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return iso;
  }
}

export default function DownloadPage() {
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [device] = useState<DeviceKind>(detectDevice);
  const [email, setEmail] = useState('');
  const [notifyState, setNotifyState] = useState<'idle' | 'done' | 'error'>('idle');
  const [copied, setCopied] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState('');

  useEffect(() => {
    setDownloadUrl(window.location.origin + '/download');
    supabase
      .rpc('get_latest_release')
      .then(({ data }) => {
        setRelease((data as AppRelease | null) ?? null);
        setLoading(false);
      });
  }, []);

  async function joinWaitlist(event: React.FormEvent) {
    event.preventDefault();
    const value = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setNotifyState('error');
      return;
    }
    const { error } = await supabase.from('ios_waitlist').insert({ email: value });
    setNotifyState(error ? 'error' : 'done');
  }

  async function copySha() {
    if (!release?.sha256) return;
    await navigator.clipboard.writeText(release.sha256);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-bq-bg">
      <header className="border-b border-black/8 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bq-dark shadow-[3px_3px_0_0_#c9f03d]">
              <Zap size={17} className="text-lime-300" />
            </span>
            <span className="font-display text-lg font-bold">BioQR</span>
          </Link>
          <Link to="/login" className="text-sm font-semibold text-black/55 hover:text-black">
            Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-black/35">Get the app</p>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">BioQR on your phone</h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-black/50">
          Show your QR anywhere — even offline — with the BioQR Android app.
        </p>

        {loading ? (
          <div className="mt-8 h-48 animate-pulse rounded-3xl bg-white/60" />
        ) : !release ? (
          <div className="mt-8 rounded-3xl border border-black/10 bg-white p-8 text-center">
            <Smartphone size={28} className="mx-auto mb-3 text-black/40" />
            <p className="font-display text-lg font-bold">No release published yet</p>
            <p className="mt-1 text-sm text-black/50">The Android app is being prepared. Check back soon.</p>
          </div>
        ) : device === 'android' ? (
          <div className="mt-8 rounded-3xl border border-black/10 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-300">
                <Smartphone size={22} />
              </span>
              <div>
                <p className="font-display text-xl font-bold">Version {release.version_name}</p>
                <p className="text-xs text-black/45">
                  {release.file_size_mb ? `${release.file_size_mb} MB · ` : ''}Released {formatDate(release.created_at)}
                </p>
              </div>
            </div>
            {release.changelog && (
              <p className="mt-4 whitespace-pre-line rounded-2xl bg-bq-bg p-4 text-sm leading-relaxed text-black/60">
                {release.changelog}
              </p>
            )}
            <a href={release.apk_url} className="mt-5 block">
              <Button type="button" variant="primary" className="w-full justify-center py-3 text-sm">
                <Download size={16} /> Download for Android ({release.version_name})
              </Button>
            </a>

            <details className="mt-6 rounded-2xl border border-black/10">
              <summary className="cursor-pointer px-4 py-3 text-sm font-bold">How to install</summary>
              <ol className="space-y-2 px-6 pb-4 text-sm text-black/60">
                {INSTALL_STEPS.map((step, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="font-bold text-black">{index + 1}.</span> {step}
                  </li>
                ))}
              </ol>
            </details>

            {release.sha256 && (
              <details className="mt-3 rounded-2xl border border-black/10">
                <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-bold">
                  <ShieldCheck size={15} /> Verify download
                </summary>
                <div className="px-4 pb-4">
                  <p className="mb-2 text-xs text-black/50">
                    SHA-256 checksum of the APK. Compare it after downloading to confirm the file is original.
                  </p>
                  <div className="flex items-center gap-2 rounded-xl bg-bq-bg px-3 py-2">
                    <code className="flex-1 break-all text-[11px] text-black/70">{release.sha256}</code>
                    <button
                      type="button"
                      onClick={copySha}
                      aria-label="Copy checksum"
                      className="shrink-0 rounded-lg p-1.5 text-black/50 transition hover:bg-black/5 hover:text-black"
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              </details>
            )}
          </div>
        ) : device === 'ios' ? (
          <div className="mt-8 rounded-3xl border border-black/10 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-bq-bg">
                <Apple size={22} />
              </span>
              <p className="font-display text-xl font-bold">iPhone app coming soon</p>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-black/55">
              Leave your email and we&apos;ll tell you the moment it lands on the App Store.
            </p>
            {notifyState === 'done' ? (
              <p className="mt-4 flex items-center gap-2 rounded-2xl bg-lime-300/40 px-4 py-3 text-sm font-semibold">
                <Check size={15} /> You&apos;re on the list. We&apos;ll be in touch!
              </p>
            ) : (
              <form onSubmit={joinWaitlist} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setNotifyState('idle');
                  }}
                  placeholder="you@example.com"
                  className="h-11 flex-1 rounded-full border border-black/15 bg-white px-4 text-sm outline-none transition focus:border-black"
                />
                <Button type="submit" variant="dark" className="justify-center">
                  Notify me
                </Button>
              </form>
            )}
            {notifyState === 'error' && (
              <p className="mt-2 text-xs font-semibold text-red-600">
                That didn&apos;t work. Please check the email and try again.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 rounded-3xl border border-black/10 bg-white p-6 shadow-sm sm:grid-cols-[200px_1fr] sm:items-center sm:p-8">
            <div className="flex justify-center rounded-2xl bg-bq-bg p-4">
              <QRCodeCanvas value={downloadUrl} size={168} bgColor="#f5f6e9" fgColor="#0d0d0d" />
            </div>
            <div>
              <p className="font-display text-xl font-bold">Open this page on your Android phone to install</p>
              <p className="mt-2 text-sm leading-relaxed text-black/55">
                Scan the QR with your phone camera, or visit <span className="font-semibold">bioqr.app/download</span> on
                your phone&apos;s browser.
              </p>
              {release && (
                <a
                  href={release.apk_url}
                  className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/10 px-3 text-xs font-semibold text-black/65 transition hover:border-black hover:text-black"
                >
                  <Download size={13} /> Or download the APK to transfer manually
                </a>
              )}
            </div>
          </div>
        )}

        <section className="mt-12">
          <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold">
            <QrCode size={18} /> How it works
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {HOW_IT_WORKS.map((step, index) => (
              <div key={step.title} className="rounded-2xl border border-black/10 bg-white p-5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-bq-dark text-xs font-bold text-lime-300">
                  {index + 1}
                </span>
                <p className="mt-3 text-sm font-bold">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-black/50">{step.text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
