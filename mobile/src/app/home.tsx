import { useEffect, useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { Loader } from '../core/ui';
import { supabase } from '../core/supabase';
import { HomeScreen } from '../modules/home';
import { clearCachedContactQr } from '../core/utils/qrCache';

export default function HomePage() {
  const router = useRouter();
  const [session, setSession] = useState<'checking' | 'in' | 'out'>('checking');
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ? 'in' : 'out');
      if (data.session?.user) {
        setUserName(data.session.user.user_metadata?.full_name ?? null);
        setUserEmail(data.session.user.email ?? null);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setSession(authSession ? 'in' : 'out');
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === 'checking') return <Loader />;
  if (session === 'out') return <Redirect href="/sign-in" />;

  return (
    <HomeScreen
      userEmail={userEmail}
      userName={userName}
      onScanQr={() => router.push('/scan-qr')}
      onShowQr={() => router.push('/show-qr')}
      onEditProfile={() => router.push('/edit-profile')}
      onSignOut={async () => {
        await supabase.auth.signOut();
        await clearCachedContactQr();
        router.replace('/sign-in');
      }}
    />
  );
}
