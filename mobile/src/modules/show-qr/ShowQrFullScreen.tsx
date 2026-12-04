import { useEffect } from 'react';
import { Pressable, Share as NativeShare, Text, View } from 'react-native';
import * as Brightness from 'expo-brightness';
import * as Clipboard from 'expo-clipboard';
import { useKeepAwake } from 'expo-keep-awake';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '../../core/theme';
import { config } from '../../core/config';
import { Body, Button, Screen } from '../../core/ui';
import { formatCountdown } from './countdown';

const LEVEL_LABELS: Record<string, string> = {
  contact: 'Contact',
  short_bio: 'Short bio',
  full_resume: 'Full resume',
};

const LEVEL_DESCRIPTIONS: Record<string, string> = {
  contact: 'Shows your name, photo, phone number and social links only.',
  short_bio: 'Also shows your headline, about section, email and city.',
  full_resume: 'Everything, including education and work experience.',
};

interface ShowQrFullScreenProps {
  token: string;
  level: string;
  expiresAt: string;
  name: string;
  onBack: () => void;
  now: number;
}

export function ShowQrFullScreen({ token, level, expiresAt, name, onBack, now }: ShowQrFullScreenProps) {
  const t = useTheme();
  useKeepAwake();

  const shareUrl = `${config.webUrl}/s/${token}`;
  const expired = new Date(expiresAt).getTime() <= now;

  // Raise brightness while the QR is on screen, restore when leaving.
  useEffect(() => {
    let previous: number | null = null;
    Brightness.getSystemBrightnessAsync()
      .then((current) => {
        previous = current;
        return Brightness.setSystemBrightnessAsync(1);
      })
      .catch(() => {});
    return () => {
      if (previous != null) {
        Brightness.setSystemBrightnessAsync(previous).catch(() => {});
      }
    };
  }, []);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ padding: 8 }}>
          <Text style={{ color: t.colors.text, fontSize: 16, fontWeight: '700' }}>← Back</Text>
        </Pressable>
      </View>

      <View style={{ alignItems: 'center', gap: 6, marginTop: 12 }}>
        <Text style={{ color: t.colors.textMuted, fontWeight: '700', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' }}>
          {LEVEL_LABELS[level] ?? level} share
        </Text>
        <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 24, textAlign: 'center' }}>{name || 'Your QR'}</Text>
      </View>

      {expired ? (
        <View style={{ alignItems: 'center', gap: 10, paddingVertical: 40 }}>
          <Text style={{ color: t.colors.danger, fontWeight: '800', fontSize: 24 }}>Expired</Text>
          <Body>Generate a new QR from the website dashboard.</Body>
          <Button label="Back" onPress={onBack} />
        </View>
      ) : (
        <>
          <View style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 24, alignSelf: 'center', marginTop: 8 }}>
            <QRCode value={shareUrl} size={260} backgroundColor="#ffffff" color="#0d0d0d" />
          </View>
          <Text style={{ color: t.colors.textMuted, textAlign: 'center', fontSize: 15, fontWeight: '600', marginTop: 10 }}>
            {formatCountdown(expiresAt, now)}
          </Text>
          <Text style={{ color: t.colors.textMuted, textAlign: 'center', fontSize: 14, lineHeight: 20, marginTop: 8 }}>
            {LEVEL_DESCRIPTIONS[level] ?? ''}
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <Button label="Copy link" variant="ghost" onPress={() => Clipboard.setStringAsync(shareUrl)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Share link" variant="dark" onPress={() => NativeShare.share({ message: shareUrl })} />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}
