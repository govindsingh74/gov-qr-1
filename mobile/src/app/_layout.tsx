import { useEffect, useState } from 'react';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '../core/supabase';
import { useSupabaseSessionLifecycle } from '../core/hooks/useSupabaseSessionLifecycle';
import { UpdateGate } from '../modules/updates';
import { Loader } from '../core/ui';

export default function RootLayout() {
  const [session, setSession] = useState<'checking' | 'in' | 'out'>('checking');

  useSupabaseSessionLifecycle();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ? 'in' : 'out');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setSession(authSession ? 'in' : 'out');
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === 'checking') return <Loader />;

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="home" />
        <Stack.Screen name="show-qr" />
        <Stack.Screen name="scan-qr" />
        <Stack.Screen name="viewer" />
      <Stack.Screen name="edit-profile" />
      </Stack>
      {session === 'out' && <Redirect href="/sign-in" />}
    </>
  );
}
