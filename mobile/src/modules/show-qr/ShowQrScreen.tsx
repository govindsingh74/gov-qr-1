import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, Share as NativeShare, Text, View } from 'react-native';
import * as Brightness from 'expo-brightness';
import * as Clipboard from 'expo-clipboard';
import { useKeepAwake } from 'expo-keep-awake';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '../../core/theme';
import { supabase } from '../../core/supabase';
import { config } from '../../core/config';
import { Body, Button, Card, Screen, Title, Toast, Loader } from '../../core/ui';
import { useOnline } from '../../core/hooks/useOnline';
import { cacheContactQr, clearCachedContactQr, getCachedContactQr, type CachedQr } from '../../core/utils/qrCache';
import { fetchActiveShares, cacheLastLevel, readLastLevel, revokeToken, type ShareRow } from './shares';
import { formatCountdown } from './countdown';

type Level = 'contact' | 'short_bio' | 'full_resume';

const LEVEL_OPTIONS: { value: Level; label: string; description: string }[] = [
  { value: 'contact', label: 'Contact only', description: 'Name, phone and social links. Works offline once created.' },
  { value: 'short_bio', label: 'Short bio', description: 'Adds photo, headline, about, email and city.' },
  { value: 'full_resume', label: 'Full resume', description: 'Adds education, experience and address.' },
];

const EXPIRY_OPTIONS: Record<Level, { minutes: number; label: string }[]> = {
  contact: [
    { minutes: 1440, label: '1 day' },
    { minutes: 10080, label: '7 days' },
    { minutes: 43200, label: '30 days' },
  ],
  short_bio: [
    { minutes: 15, label: '15 min' },
    { minutes: 60, label: '1 hour' },
    { minutes: 1440, label: '24 hours' },
  ],
  full_resume: [
    { minutes: 15, label: '15 min' },
    { minutes: 60, label: '1 hour' },
    { minutes: 1440, label: '24 hours' },
  ],
};

const DEFAULT_EXPIRY_INDEX: Record<Level, number> = {
  contact: 2,
  short_bio: 1,
  full_resume: 0,
};

function friendlyError(message: string): string {
  if (/too many share links/i.test(message)) return 'Too many QR codes, try again later.';
  if (/signed in/i.test(message)) return 'You are not signed in. Please log in again.';
  if (/fetch|network/i.test(message)) return 'No internet connection. Please try again when back online.';
  return message || 'Something went wrong. Please try again.';
}

export function ShowQrScreen() {
  const t = useTheme();
  const online = useOnline();

  const [userId, setUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<Level>('contact');
  const [expiryIndex, setExpiryIndex] = useState(DEFAULT_EXPIRY_INDEX.contact);
  const [activeToken, setActiveToken] = useState<{ token: string; level: Level; expiresAt: string } | null>(null);
  const [quickQr, setQuickQr] = useState<CachedQr | null>(null);
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useKeepAwake();

  useEffect(() => {
    if (!activeToken) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeToken]);

  const expired = activeToken ? new Date(activeToken.expiresAt).getTime() <= now : false;

  // Screen brightness up while the QR is shown, restored on exit.
  useEffect(() => {
    let previous: number | null = null;
    if (activeToken && !expired) {
      Brightness.getSystemBrightnessAsync()
        .then((current) => {
          previous = current;
          return Brightness.setSystemBrightnessAsync(1);
        })
        .catch(() => {});
    }
    return () => {
      if (previous != null) {
        Brightness.setSystemBrightnessAsync(previous).catch(() => {});
      }
    };
  }, [activeToken, expired]);

  const loadShares = useCallback(async (uid: string) => {
    try {
      setShares(await fetchActiveShares(uid));
    } catch {
      // Non-critical list; ignore failures.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      if (cancelled) return;
      setUserId(uid);
      if (!uid) {
        setLoading(false);
        return;
      }
      const cached = await getCachedContactQr(uid);
      if (!cancelled) setQuickQr(cached);

      const lastLevel = await readLastLevel();
      if (!cancelled && (lastLevel === 'contact' || lastLevel === 'short_bio' || lastLevel === 'full_resume')) {
        setSelectedLevel(lastLevel);
        setExpiryIndex(DEFAULT_EXPIRY_INDEX[lastLevel]);
      }

      const { data: profileData } = await supabase.from('profiles').select('full_name').eq('user_id', uid).maybeSingle();
      if (!cancelled && profileData?.full_name) setFullName(profileData.full_name);

      await loadShares(uid);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadShares]);

  const shareUrl = activeToken ? `${config.webUrl}/s/${activeToken.token}` : '';
  const quickQrUrl = quickQr ? `${config.webUrl}/s/${quickQr.token}` : '';

  async function handleGenerate() {
    if (!userId || generating) return;
    setGenerating(true);
    setError('');
    const minutes = EXPIRY_OPTIONS[selectedLevel][expiryIndex].minutes;
    const { data, error: rpcError } = await supabase.rpc('create_share_token', {
      p_level: selectedLevel,
      p_ttl_minutes: minutes,
    });
    if (rpcError || !data) {
      setGenerating(false);
      setError(friendlyError(rpcError?.message ?? ''));
      return;
    }
    const payload = data as { token: string; expires_at: string };
    setActiveToken({ token: payload.token, level: selectedLevel, expiresAt: payload.expires_at });
    setNow(Date.now());
    setGenerating(false);
    await cacheLastLevel(selectedLevel);
    if (selectedLevel === 'contact') {
      const cached: CachedQr = { token: payload.token, level: 'contact', expiresAt: payload.expires_at, userId };
      await cacheContactQr(cached);
      setQuickQr(cached);
    }
    loadShares(userId);
  }

  async function handleRevoke(token: string, isQuickQr: boolean) {
    try {
      await revokeToken(token);
    } catch {
      setError('Could not revoke that QR. Please try again.');
      return;
    }
    if (isQuickQr) {
      await clearCachedContactQr();
      setQuickQr(null);
    }
    setShares((current) => current.filter((row) => row.token !== token));
    if (activeToken?.token === token) setActiveToken(null);
    if (userId) loadShares(userId);
  }

  const levelBadge = useMemo(() => {
    if (!activeToken) return '';
    return LEVEL_OPTIONS.find((option) => option.value === activeToken.level)?.label ?? activeToken.level;
  }, [activeToken]);

  if (loading) return <Loader />;

  if (!userId) {
    return (
      <Screen>
        <Title>Not signed in</Title>
        <Body>Please log in to share your QR.</Body>
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Show my QR</Title>

      {error ? <Toast message={error} tone="error" /> : null}

      {quickQr && (
        <Card style={{ borderColor: t.colors.accent, borderWidth: 2 }}>
          <View style={{ gap: 10 }}>
            <Text style={{ color: t.colors.success, fontWeight: '800', fontSize: 12, letterSpacing: 1 }}>WORKS OFFLINE</Text>
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 18 }}>Quick QR · Contact</Text>
            <View style={{ backgroundColor: '#ffffff', padding: 12, borderRadius: 16, alignSelf: 'center' }}>
              <QRCode value={quickQrUrl} size={180} backgroundColor="#ffffff" color="#0d0d0d" />
            </View>
            <Text style={{ color: t.colors.textMuted, textAlign: 'center', fontSize: 13 }}>
              {formatCountdown(quickQr.expiresAt, now)}
            </Text>
            <Button label="Revoke Quick QR" onPress={() => handleRevoke(quickQr.token, true)} variant="danger" />
          </View>
        </Card>
      )}

      {activeToken && !expired ? (
        <Card>
          <View style={{ gap: 12 }}>
            <Text
              style={{
                color: t.colors.textMuted,
                fontWeight: '700',
                fontSize: 12,
                letterSpacing: 1,
                textTransform: 'uppercase',
              }}
            >
              {levelBadge}
            </Text>
            <View style={{ backgroundColor: '#ffffff', padding: 16, borderRadius: 20, alignSelf: 'center' }}>
              <QRCode value={shareUrl} size={240} backgroundColor="#ffffff" color="#0d0d0d" />
            </View>
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 20, textAlign: 'center' }}>
              {fullName || 'Your QR'}
            </Text>
            <Text style={{ color: t.colors.textMuted, textAlign: 'center', fontSize: 15, fontWeight: '600' }}>
              {formatCountdown(activeToken.expiresAt, now)}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button label="Copy link" variant="ghost" onPress={() => Clipboard.setStringAsync(shareUrl)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Share link" variant="dark" onPress={() => NativeShare.share({ message: shareUrl })} />
              </View>
            </View>
            <Button label="Revoke now" onPress={() => handleRevoke(activeToken.token, false)} variant="danger" />
          </View>
        </Card>
      ) : activeToken && expired ? (
        <Card>
          <View style={{ gap: 12, alignItems: 'center', paddingVertical: 16 }}>
            <Text style={{ color: t.colors.danger, fontWeight: '800', fontSize: 24 }}>Expired</Text>
            <Button label="Generate new QR" onPress={handleGenerate} loading={generating} />
          </View>
        </Card>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            {LEVEL_OPTIONS.map((option) => {
              const disabled = !online && option.value !== 'contact';
              const selected = option.value === selectedLevel;
              return (
                <Pressable
                  key={option.value}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled }}
                  onPress={() => {
                    setSelectedLevel(option.value);
                    setExpiryIndex(DEFAULT_EXPIRY_INDEX[option.value]);
                  }}
                  style={({ pressed }) => ({
                    borderRadius: 20,
                    borderWidth: 2,
                    borderColor: selected ? t.colors.accent : t.colors.border,
                    backgroundColor: t.colors.surface,
                    padding: 16,
                    opacity: disabled ? 0.4 : pressed ? 0.9 : 1,
                  })}
                >
                  <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>{option.label}</Text>
                  <Text style={{ color: t.colors.textMuted, fontSize: 13, marginTop: 4, lineHeight: 19 }}>
                    {disabled ? 'Needs internet to create. Contact QR works offline.' : option.description}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {EXPIRY_OPTIONS[selectedLevel].map((option, index) => {
              const selected = index === expiryIndex;
              return (
                <Pressable
                  key={option.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setExpiryIndex(index)}
                  style={{
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: selected ? t.colors.accent : t.colors.border,
                    backgroundColor: selected ? t.colors.accent : 'transparent',
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                  }}
                >
                  <Text style={{ color: selected ? t.colors.accentText : t.colors.text, fontWeight: '700', fontSize: 13 }}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Button
            label="Generate QR"
            onPress={handleGenerate}
            loading={generating}
            disabled={!online && selectedLevel !== 'contact'}
          />
        </>
      )}

      <View style={{ gap: 10, marginTop: 8 }}>
        <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>Active shares</Text>
        {shares.length === 0 ? (
          <Body>No active shares right now.</Body>
        ) : (
          shares.map((row) => (
            <Card key={row.token} style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 14, textTransform: 'capitalize' }}>
                    {row.level.replace('_', ' ')}
                  </Text>
                  <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                    {formatCountdown(row.expires_at, now)} · {row.view_count} views
                  </Text>
                </View>
                <Button
                  label="Revoke"
                  variant="ghost"
                  onPress={() => handleRevoke(row.token, quickQr?.token === row.token)}
                  style={{ minHeight: 40, paddingHorizontal: 14 }}
                />
              </View>
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}
