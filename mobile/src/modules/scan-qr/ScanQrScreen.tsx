import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../core/theme';
import { Body, Button, Card, Screen, Title } from '../../core/ui';
import { useOnline } from '../../core/hooks/useOnline';
import { parseQr, type ParsedQr } from '../../core/utils/parseQr';
import { clearRecentScans, loadRecentScans, type RecentScan } from './recentScans';

interface ScanQrScreenProps {
  onScanned: (parsed: ParsedQr) => void;
}

export function ScanQrScreen({ onScanned }: ScanQrScreenProps) {
  const t = useTheme();
  const online = useOnline();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [error, setError] = useState('');
  const [recent, setRecent] = useState<RecentScan[]>([]);
  const lastScanRef = useRef<{ value: string; at: number } | null>(null);
  const navigatingRef = useRef(false);

  const refreshRecent = useCallback(() => {
    loadRecentScans().then(setRecent);
  }, []);

  useEffect(() => {
    refreshRecent();
  }, [refreshRecent]);

  const handleScan = useCallback(
    ({ data }: { data: string }) => {
      if (navigatingRef.current) return;
      const parsed = parseQr(data);
      if (!parsed) {
        const now = Date.now();
        const last = lastScanRef.current;
        // Rate the rejection notice so it does not spam on every frame.
        if (!last || last.value !== data || now - last.at > 3000) {
          lastScanRef.current = { value: data, at: now };
          setError('This is not a BioQR code');
        }
        return;
      }
      if (!online) {
        setError('You need internet to view the biodata');
        return;
      }
      navigatingRef.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onScanned(parsed);
    },
    [online, onScanned],
  );

  if (!permission) return <Screen />;

  if (!permission.granted) {
    return (
      <Screen>
        <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
          <Title>Camera access needed</Title>
          <Body>
            BioQR uses your camera only to scan BioQR codes. Nothing is recorded or uploaded.
          </Body>
          <Button label="Allow camera" onPress={() => requestPermission()} />
          {permission.canAskAgain === false && (
            <Button
              label="Open settings"
              variant="ghost"
              onPress={() => Linking.openSettings().catch(() => {})}
            />
          )}
        </View>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={handleScan}
        enableTorch={torchOn}
      />
      {/* Square scan frame */}
      <View pointerEvents="none" style={styles.frameWrap}>
        <View style={[styles.frame, { borderColor: t.colors.accent }]} />
      </View>

      <View style={styles.topBar} pointerEvents="box-none">
        <Card style={{ padding: 10, alignSelf: 'center' }}>
          <Text style={{ color: t.colors.text, fontWeight: '600', fontSize: 14 }}>Point at a BioQR code</Text>
        </Card>
      </View>

      <View style={styles.bottomBar} pointerEvents="box-none">
        {!online && (
          <Card style={{ marginBottom: 8, alignSelf: 'stretch' }}>
            <Body>You need internet to view the biodata</Body>
          </Card>
        )}
        {error ? (
          <Card style={{ marginBottom: 8, alignSelf: 'stretch' }}>
            <Text style={{ color: t.colors.danger, fontWeight: '600', fontSize: 14 }}>{error}</Text>
          </Card>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
          <View style={{ flex: 1 }}>
            <Button
              label={torchOn ? 'Torch off' : 'Torch on'}
              variant="dark"
              onPress={() => setTorchOn((on) => !on)}
              style={{ minHeight: 48 }}
            />
          </View>
        </View>
      </View>

      {recent.length > 0 && (
        <View style={[styles.recentWrap, { backgroundColor: t.colors.background }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>Recent scans</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                clearRecentScans().then(() => setRecent([]));
              }}
            >
              <Text style={{ color: t.colors.danger, fontWeight: '600', fontSize: 13 }}>Clear history</Text>
            </Pressable>
          </View>
          {recent.slice(0, 5).map((item) => (
            <Pressable
              key={item.link}
              accessibilityRole="button"
              onPress={() => {
                // Reopening uses the viewer route; validity is re-checked there.
                onScanned(parseQr(item.link) ?? { kind: 'share', value: '' });
              }}
              style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: t.colors.border }}
            >
              <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>
                {item.name || 'Unknown'}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 12 }} numberOfLines={1}>
                {[item.headline, item.level, new Date(item.scannedAt).toLocaleDateString()].filter(Boolean).join(' · ')}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frameWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 260,
    height: 260,
    borderWidth: 3,
    borderRadius: 24,
  },
  topBar: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  recentWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingBottom: 28,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
});
