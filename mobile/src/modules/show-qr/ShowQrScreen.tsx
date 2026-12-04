import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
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
import { fetchActiveShares, revokeToken, type ShareRow } from './shares';
import { formatCountdown } from './countdown';
import { ShowQrFullScreen } from './ShowQrFullScreen';

type Level = 'contact' | 'short_bio' | 'full_resume';

const LEVEL_OPTIONS: { value: Level; label: string; description: string }[] = [
  { value: 'contact', label: 'Contact only', description: 'Name, photo, phone and social links only.' },
  { value: 'short_bio', label: 'Short bio', description: 'Adds headline, about, email and city.' },
  { value: 'full_resume', label: 'Full resume', description: 'Everything, including education and work.' },
];

// One shared set of expiry choices for every level. "Permanent" sends the
// server-side maximum (10 years), which the countdown displays as Permanent.
const EXPIRY_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 60, label: '1 hour' },
  { minutes: 1440, label: '24 hours' },
  { minutes: 10080, label: '7 days' },
  { minutes: 5256000, label: 'Permanent' },
];

const DEFAULT_EXPIRY_INDEX = 3;

const LEVEL_LABELS: Record<string, string> = {
  contact: 'Contact',
  short_bio: 'Short bio',
  full_resume: 'Full resume',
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
  const [expiryIndex, setExpiryIndex] = useState(DEFAULT_EXPIRY_INDEX);
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [quickQr, setQuickQr] = useState<CachedQr | null>(null);
  const [showing, setShowing] = useState<ShareRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useKeepAwake();

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadShares = useCallback(async (uid: string) => {
    try {
      const rows = await fetchActiveShares(uid);
      setShares(rows);
      // Keep the newest contact token cached so the Quick QR works offline.
      const contactRow = rows.find((row) => row.level === 'contact');
      if (contactRow) {
        await cacheContactQr({ token: contactRow.token, level: 'contact', expiresAt: contactRow.expires_at, userId: uid });
      } else {
        await clearCachedContactQr();
      }
    } catch {
      // Offline or network failure: the cached Quick QR still applies.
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

      const { data: profileData } = await supabase.from('profiles').select('full_name').eq('user_id', uid).maybeSingle();
      if (!cancelled && profileData?.full_name) setFullName(profileData.full_name);

      await loadShares(uid);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [loadShares]);

  async function handleGenerate() {
    if (!userId || generating) return;
    setGenerating(true);
    setError('');
    const minutes = EXPIRY_OPTIONS[expiryIndex].minutes;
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
    const row: ShareRow = {
      token: payload.token,
      level: selectedLevel,
      expires_at: payload.expires_at,
      view_count: 0,
      revoked: false,
    };
    setShares((current) => [row, ...current]);
    setGenerating(false);
    if (selectedLevel === 'contact') {
      const cached: CachedQr = { token: payload.token, level: 'contact', expiresAt: payload.expires_at, userId };
      await cacheContactQr(cached);
      setQuickQr(cached);
    }
    // Jump straight into the big-QR view so it can be shown immediately.
    setShowing(row);
    loadShares(userId);
  }

  async function handleRevoke(token: string) {
    try {
      await revokeToken(token);
    } catch {
      setError('Could not revoke that QR. Please try again.');
      return;
    }
    await clearCachedContactQr();
    setQuickQr(null);
    setShares((current) => current.filter((row) => row.token !== token));
    if (userId) loadShares(userId);
  }

  const sortedShares = useMemo(
    () => [...shares].sort((a, b) => a.level.localeCompare(b.level)),
    [shares],
  );

  if (loading) return <Loader />;

  if (!userId) {
    return (
      <Screen>
        <Title>Not signed in</Title>
        <Body>Please log in to share your QR.</Body>
      </Screen>
    );
  }

  if (showing) {
    return (
      <ShowQrFullScreen
        token={showing.token}
        level={showing.level}
        expiresAt={showing.expires_at}
        name={fullName}
        onBack={() => setShowing(null)}
        now={now}
      />
    );
  }

  return (
    <Screen>
      <Title>Show my QR</Title>
      <Body>Pick what to share and how long it stays live.</Body>

      {error ? <Toast message={error} tone="error" /> : null}

      {!online && quickQr && (
        <Card style={{ borderColor: t.colors.accent, borderWidth: 2 }}>
          <View style={{ gap: 10 }}>
            <Text style={{ color: t.colors.success, fontWeight: '800', fontSize: 12, letterSpacing: 1 }}>WORKS OFFLINE</Text>
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 18 }}>Quick QR · Contact</Text>
            <View style={{ backgroundColor: '#ffffff', padding: 12, borderRadius: 16, alignSelf: 'center' }}>
              <QRCode value={`${config.webUrl}/s/${quickQr.token}`} size={180} backgroundColor="#ffffff" color="#0d0d0d" />
            </View>
            <Text style={{ color: t.colors.textMuted, textAlign: 'center', fontSize: 13 }}>
              {formatCountdown(quickQr.expiresAt, now)}
            </Text>
            <Button label="Revoke Quick QR" onPress={() => handleRevoke(quickQr.token)} variant="danger" />
          </View>
        </Card>
      )}
      {!online && !quickQr && (
        <Card>
          <Body>You are offline and have no saved contact QR. Reconnect to load your codes.</Body>
        </Card>
      )}

      <View style={{ gap: 10 }}>
        {LEVEL_OPTIONS.map((option) => {
          const selected = option.value === selectedLevel;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setSelectedLevel(option.value)}
              style={({ pressed }) => ({
                borderRadius: 20,
                borderWidth: 2,
                borderColor: selected ? t.colors.accent : t.colors.border,
                backgroundColor: t.colors.surface,
                padding: 16,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>{option.label}</Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 13, marginTop: 4, lineHeight: 19 }}>{option.description}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {EXPIRY_OPTIONS.map((option, index) => {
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

      <Button label="Generate QR" onPress={handleGenerate} loading={generating} disabled={!online} />

      <View style={{ gap: 10, marginTop: 8 }}>
        <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>Your QR codes</Text>
        {sortedShares.length === 0 ? (
          <Card>
            <Body>Nothing here yet. Generate a QR above, or create one on the website dashboard.</Body>
          </Card>
        ) : (
          sortedShares.map((row) => (
            <Card key={row.token} style={{ padding: 16 }}>
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 15, textTransform: 'capitalize', flex: 1 }}>
                    {LEVEL_LABELS[row.level] ?? row.level}
                  </Text>
                  <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                    {formatCountdown(row.expires_at, now)} · {row.view_count} views
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Button label="Show QR" variant="primary" onPress={() => setShowing(row)} style={{ minHeight: 46 }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button label="Revoke" variant="ghost" onPress={() => handleRevoke(row.token)} style={{ minHeight: 46 }} />
                  </View>
                </View>
              </View>
            </Card>
          ))
        )}
      </View>
    </Screen>
  );
}
