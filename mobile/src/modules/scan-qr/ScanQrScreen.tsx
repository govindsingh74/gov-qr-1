import { useTheme } from '../../core/theme';
import { Body, Screen, Title } from '../../core/ui';

export function ScanQrScreen() {
  const t = useTheme();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: 8, alignItems: 'center' }}>
        <Title>Coming next</Title>
        <Body>QR scanning will arrive in a future update.</Body>
        <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>Scan QR</Text>
      </View>
    </Screen>
  );
}
