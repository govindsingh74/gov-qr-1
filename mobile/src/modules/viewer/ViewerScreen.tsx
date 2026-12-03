import { useTheme } from '../../core/theme';
import { Body, Screen, Title } from '../../core/ui';

export function ViewerScreen() {
  const t = useTheme();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center', gap: 8, alignItems: 'center' }}>
        <Title>Coming next</Title>
        <Body>Viewing scanned profiles will arrive in a future update.</Body>
        <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>Viewer</Text>
      </View>
    </Screen>
  );
}
