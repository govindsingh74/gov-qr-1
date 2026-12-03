import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import * as Application from 'expo-application';
import { supabase } from '../../core/supabase';
import { config } from '../../core/config';
import { useTheme } from '../../core/theme';
import { Body, Button, Card, Screen, Title, Loader } from '../../core/ui';
import { useOnline } from '../../core/hooks/useOnline';

interface LatestRelease {
  version_name: string;
  version_code: number;
  min_supported_code: number;
}

type UpdateState =
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'optional'; release: LatestRelease }
  | { kind: 'required'; release: LatestRelease };

export function UpdateGate({ children }: { children: React.ReactNode }) {
  const online = useOnline();
  const [state, setState] = useState<UpdateState>({ kind: 'loading' });

  useEffect(() => {
    if (!online) {
      // No connection: skip the check rather than block the user.
      setState({ kind: 'none' });
      return;
    }
    let cancelled = false;
    setState({ kind: 'loading' });
    (async () => {
      try {
        const { data } = await supabase.rpc('get_latest_release');
        if (cancelled) return;
        const release = (Array.isArray(data) ? data[0] : data) as LatestRelease | null;
        if (!release) {
          setState({ kind: 'none' });
          return;
        }
        const installed = Application.nativeBuildVersion ? Number(Application.nativeBuildVersion) : 1;
        if (installed < release.min_supported_code) {
          setState({ kind: 'required', release });
        } else if (installed < release.version_code) {
          setState({ kind: 'optional', release });
        } else {
          setState({ kind: 'none' });
        }
      } catch {
        if (!cancelled) setState({ kind: 'none' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [online]);

  if (state.kind === 'loading') return <Loader />;

  if (state.kind === 'required') {
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
          <Title>Please update to continue</Title>
          <Body>
            This version of BioQR is too old. Update to v{state.release.version_name} to keep using the app.
          </Body>
          <Button
            label={`Update to v${state.release.version_name}`}
            onPress={() => Linking.openURL(`${config.webUrl}/download`).catch(() => {})}
          />
        </View>
      </Screen>
    );
  }

  if (state.kind === 'optional') {
    return (
      <View style={{ flex: 1 }}>
        <DismissableUpdateCard versionName={state.release.version_name}>{children}</DismissableUpdateCard>
      </View>
    );
  }

  return <>{children}</>;
}

function DismissableUpdateCard({ versionName, children }: { versionName: string; children: React.ReactNode }) {
  const t = useTheme();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.colors.accent }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={{ fontWeight: '800', color: t.colors.accentText }}>Update available: v{versionName}</Text>
            <Button
              label="Get the update"
              onPress={() => Linking.openURL(`${config.webUrl}/download`).catch(() => {})}
              variant="dark"
              style={{ minHeight: 44 }}
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss update" onPress={() => setDismissed(true)}>
            <Text style={{ color: t.colors.accentText, fontSize: 18, fontWeight: '700', paddingHorizontal: 8 }}>✕</Text>
          </Pressable>
        </Card>
      </View>
      {children}
    </View>
  );
}
