import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, Text, View } from 'react-native';
import * as Application from 'expo-application';
import { useTheme } from '../../core/theme';
import { supabase } from '../../core/supabase';
import { config } from '../../core/config';
import { Body, Button, Card, Screen, Title } from '../../core/ui';
import { useOnline } from '../../core/hooks/useOnline';
import { fetchOwnProfile, type ProfileSummary } from './profile';

interface HomeScreenProps {
  userName: string | null;
  userEmail: string | null;
  onSignOut: () => void;
  onShowQr: () => void;
  onScanQr: () => void;
  onEditProfile: () => void;
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

function firstName(fullName: string | null, fallback: string | null): string {
  const name = fullName?.trim() || fallback?.split('@')[0] || 'there';
  return name.split(/\s+/)[0];
}

export function HomeScreen({ userName, userEmail, onSignOut, onShowQr, onScanQr, onEditProfile }: HomeScreenProps) {
  const t = useTheme();
  const online = useOnline();
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    currentUserId().then((id) => {
      if (!id || cancelled) return;
      fetchOwnProfile(id).then((p) => {
        if (!cancelled) setProfile(p);
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const greeting = useMemo(
    () => firstName(profile?.full_name ?? null, userName ?? userEmail),
    [profile, userName, userEmail],
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24 }}>
        {profile?.photo_url ? (
          <Image source={{ uri: profile.photo_url }} style={{ width: 52, height: 52, borderRadius: 16 }} />
        ) : (
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              backgroundColor: t.colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 22, fontWeight: '800', color: t.colors.accentText }}>
              {greeting.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Title>Hi, {greeting}</Title>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menu"
          onPress={() => setMenuOpen((open) => !open)}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: t.colors.border,
          }}
        >
          <Text style={{ color: t.colors.text, fontSize: 20, fontWeight: '700' }}>⋯</Text>
        </Pressable>
      </View>

      {!online && (
        <Card style={{ backgroundColor: t.isDark ? '#3a2f00' : '#fff8e0' }}>
          <Body>You&apos;re offline. Your saved contact QR still works.</Body>
        </Card>
      )}

      {menuOpen && (
        <Card>
          <View style={{ gap: 12 }}>
            <Button
              label="Edit profile here"
              onPress={onEditProfile}
              variant="primary"
            />
            <Button
              label="Edit profile on website"
              onPress={() => Linking.openURL(`${config.webUrl}/dashboard`).catch(() => {})}
              variant="dark"
            />
            <Button label="Log out" onPress={onSignOut} variant="ghost" />
            <Text style={{ color: t.colors.textMuted, fontSize: 12, textAlign: 'center' }}>
              BioQR v{Application.nativeApplicationVersion ?? '1.0.0'} (build {Application.nativeBuildVersion ?? '1'})
            </Text>
          </View>
        </Card>
      )}

      <View style={{ flex: 1, justifyContent: 'center', gap: 16, marginTop: 16 }}>
        <Button label="Show my QR" onPress={onShowQr} variant="primary" style={{ minHeight: 96 }} />
        <Button label="Scan a QR" onPress={onScanQr} variant="dark" style={{ minHeight: 96 }} />
      </View>
    </Screen>
  );
}
