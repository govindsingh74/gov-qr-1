import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../../core/theme';
import { config } from '../../core/config';
import { Body, Button, Card, Screen, Title, Toast, Loader } from '../../core/ui';
import { fetchPublicProfile, fetchSharedProfile, levelLabel, type SharedProfile } from './profileData';
import { confirmSaveAnyway, saveContact, shareProfilePdf } from './actions';

export type ViewerKind = 'share' | 'public';

interface ViewerScreenProps {
  kind: ViewerKind;
  value: string;
  onScanAgain: () => void;
  onLoaded?: (profile: SharedProfile) => void;
}

const EXTERNAL_LINK_PATTERNS = [
  /^tel:/i,
  /^mailto:/i,
  /^sms:/i,
  /^whatsapp:/i,
  /^https?:\/\//i,
];

export function ViewerScreen({ kind, value, onScanAgain, onLoaded }: ViewerScreenProps) {
  const t = useTheme();
  const [profile, setProfile] = useState<SharedProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setFailed(false);
      try {
        const data = kind === 'share' ? await fetchSharedProfile(value) : await fetchPublicProfile(value);
        if (cancelled) return;
        if (!data) {
          setProfile(null);
        } else {
          setProfile(data);
          onLoaded?.(data);
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [kind, value, reloadKey, onLoaded]);

  const pageUrl = `${config.webUrl}${kind === 'share' ? `/s/${value}` : `/p/${value}`}?embed=1`;

  // When the website address in the app is a placeholder or the page cannot
  // load, show the biodata natively instead of a broken web view.
  const webPageUsable = config.webUrl.startsWith('https://') && config.webUrl !== 'https://bioqr.app';

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(''), 2600);
  }, []);

  async function handleSaveContact() {
    if (!profile) return;
    const result = await saveContact(profile);
    if (result === 'saved') {
      showToast('Saved to contacts');
    } else if (result === 'no-phone') {
      showToast('No phone number was shared for this profile');
    } else if (result === 'duplicate') {
      confirmSaveAnyway(async () => {
        // Forced save: bypass duplicate check by writing directly.
        try {
          const Contacts = await import('expo-contacts');
          await Contacts.addContactAsync({
            contactType: Contacts.ContactTypes.Person,
            name: profile.full_name ?? '',
            firstName: (profile.full_name ?? '').split(/\s+/)[0] || '',
            lastName: (profile.full_name ?? '').split(/\s+/).slice(1).join(' ') || undefined,
            phoneNumbers: [{ number: profile.phone!, label: 'mobile' }],
            emails: profile.email ? [{ email: profile.email, label: 'home' }] : [],
            company: profile.business_name ?? undefined,
            jobTitle: profile.headline ?? undefined,
            urlAddresses: profile.website ? [{ url: profile.website, label: 'home' }] : [],
            note: 'Saved from BioQR',
          });
          showToast('Saved to contacts');
        } catch {
          showToast('Could not save the contact');
        }
      });
    } else if (result === 'error') {
      showToast('Could not save the contact');
    }
  }

  async function handleSharePdf() {
    if (!profile) return;
    showToast('Building PDF…');
    try {
      await shareProfilePdf(profile);
      setToast('');
    } catch {
      showToast('Could not create the PDF');
    }
  }

  if (loading) return <Loader />;

  if (failed && !profile) {
    return (
      <Screen>
        <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
          <Title>Something went wrong</Title>
          <Body>Check your connection and try again.</Body>
          <Button label="Retry" onPress={() => setReloadKey((k) => k + 1)} />
          <Button label="Scan again" variant="ghost" onPress={onScanAgain} />
        </View>
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen>
        <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
          <Title>This QR has expired or was revoked</Title>
          <Body>The person sharing may have turned this link off.</Body>
          <Button label="Scan again" onPress={onScanAgain} />
        </View>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      {toast ? (
        <View style={{ position: 'absolute', top: 12, left: 16, right: 16, zIndex: 10 }}>
          <Toast message={toast} tone="success" />
        </View>
      ) : null}

      <ScrollView horizontal pagingEnabled style={{ flex: 1 }}>
        <View style={{ flex: 1, minWidth: '100%' }}>
          <Card style={{ borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, paddingVertical: 10 }}>
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 13, textAlign: 'center', letterSpacing: 1, textTransform: 'uppercase' }}>
              {levelLabel(profile.level)}
              {profile.expires_at
                ? ` · valid until ${new Date(profile.expires_at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`
                : ''}
            </Text>
          </Card>
          {webPageUsable ? (
            <WebView
              key={webKey}
              source={{ uri: pageUrl }}
              style={{ flex: 1, backgroundColor: t.colors.background }}
              originWhitelist={['*']}
              onError={() => setFailed(true)}
              onShouldStartLoadWithRequest={(request) => {
                // Keep only the biodata page itself inside the WebView.
                if (request.url.startsWith(pageUrl) || request.url.startsWith(`${config.webUrl}/s/${value}`) || request.url.startsWith(`${config.webUrl}/p/${value}`)) {
                  return true;
                }
                if (EXTERNAL_LINK_PATTERNS.some((pattern) => pattern.test(request.url))) {
                  Linking.openURL(request.url).catch(() => {});
                }
                return false;
              }}
            />
          ) : (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
              {profile.photo_url ? (
                <Image source={{ uri: profile.photo_url }} style={{ width: 88, height: 88, borderRadius: 24 }} />
              ) : null}
              <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 24 }}>{profile.full_name ?? 'BioQR profile'}</Text>
              {profile.headline ? <Text style={{ color: t.colors.textMuted, fontSize: 14 }}>{profile.headline}</Text> : null}
              {profile.about && profile.level !== 'contact' ? (
                <Text style={{ color: t.colors.text, fontSize: 14, lineHeight: 21 }}>{profile.about}</Text>
              ) : null}
              {profile.phone ? <Text style={{ color: t.colors.text, fontSize: 15, fontWeight: '600' }}>{profile.phone}</Text> : null}
              {profile.level !== 'contact' && profile.email ? (
                <Text style={{ color: t.colors.text, fontSize: 15, fontWeight: '600' }}>{profile.email}</Text>
              ) : null}
              {profile.work_experience.map((item, index) => (
                <View key={`${item.company}-${index}`} style={{ gap: 2 }}>
                  <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 14 }}>{item.role}</Text>
                  <Text style={{ color: t.colors.textMuted, fontSize: 13 }}>
                    {item.company}
                    {item.location ? ` · ${item.location}` : ''}
                  </Text>
                  {item.description ? <Text style={{ color: t.colors.textMuted, fontSize: 13 }}>{item.description}</Text> : null}
                </View>
              ))}
              {profile.education.map((item, index) => (
                <View key={`${item.institution}-${index}`} style={{ gap: 2 }}>
                  <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 14 }}>{item.level}</Text>
                  <Text style={{ color: t.colors.textMuted, fontSize: 13 }}>{item.institution}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 8, padding: 12, paddingBottom: 24, borderTopWidth: 1, borderTopColor: t.colors.border, backgroundColor: t.colors.surface }}>
        <View style={{ flex: 1 }}>
          <Button label="Save Contact" variant="primary" onPress={handleSaveContact} style={{ minHeight: 50 }} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Share PDF" variant="dark" onPress={handleSharePdf} style={{ minHeight: 50 }} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Scan another" variant="ghost" onPress={onScanAgain} style={{ minHeight: 50 }} />
        </View>
      </View>
    </View>
  );
}
