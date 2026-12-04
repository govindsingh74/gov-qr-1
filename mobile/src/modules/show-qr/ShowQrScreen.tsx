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

const LEVEL_LABELS: Record<string, string> = {
  contact: 'Contact',
  short_bio: 'Short bio',
  full_resume: 'Full resume',
};

export function ShowQrScreen() {
  const t = useTheme();
  const online = useOnline();

  const [userId, setUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [quickQr, setQuickQr] = useState<CachedQr | null>(null);
  const [showing, setShowing] = useState<ShareRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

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
        <Body>Please log in to show your QR.</Body>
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
      <Body>Your QR codes are created on the website dashboard. Pick one to show it.</Body>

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

      <View style={{ gap: 10, marginTop: 8 }}>
        <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>Your QR codes</Text>
        {sortedShares.length === 0 ? (
          <Card>
            <Body>No QR codes yet. Open the dashboard on the website, go to Share QR, and generate one.</Body>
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
