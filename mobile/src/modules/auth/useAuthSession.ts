import { useEffect, useState } from 'react';
import { supabase } from '../../core/supabase';

export function useAuthSession(): 'checking' | 'in' | 'out' {
  const [session, setSession] = useState<'checking' | 'in' | 'out'>('checking');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ? 'in' : 'out');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setSession(authSession ? 'in' : 'out');
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return session;
}
