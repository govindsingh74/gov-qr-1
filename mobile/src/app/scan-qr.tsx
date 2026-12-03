import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { ScanQrScreen } from '../../modules/scan-qr';
import { addRecentScan, loadRecentScans, type RecentScan } from '../../modules/scan-qr/recentScans';
import { fetchPublicProfile, fetchSharedProfile } from '../../modules/viewer';
import { parseQr } from '../../core/utils/parseQr';
import { useEffect, useRef } from 'react';

export default function ScanQrPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ reopen?: string }>();
  const reopenedRef = useRef(false);

  // Reopening from "Recent scans": validate the link first, then show the
  // viewer, or the expired message if it no longer resolves.
  useEffect(() => {
    if (!params.reopen || reopenedRef.current) return;
    reopenedRef.current = true;
    (async () => {
      const parsed = parseQr(params.reopen!);
      if (!parsed) {
        Alert.alert('This QR has expired or was revoked');
        return;
      }
      try {
        const data =
          parsed.kind === 'share' ? await fetchSharedProfile(parsed.value) : await fetchPublicProfile(parsed.value);
        if (!data) {
          Alert.alert('This QR has expired or was revoked');
          return;
        }
        router.replace({ pathname: '/viewer', params: { kind: parsed.kind, value: parsed.value } });
      } catch {
        Alert.alert('Could not open that scan. Check your connection.');
      }
    })();
  }, [params.reopen, router]);

  return (
    <ScanQrScreen
      onScanned={(parsed) => {
        router.push({ pathname: '/viewer', params: { kind: parsed.kind, value: parsed.value } });
      }}
    />
  );
}

export async function recordRecentScan(name: string, headline: string | null, level: string | null, link: string) {
  const entry: RecentScan = { name, headline, level, scannedAt: new Date().toISOString(), link };
  const existing = await loadRecentScans();
  await addRecentScan(entry);
  void existing;
}
