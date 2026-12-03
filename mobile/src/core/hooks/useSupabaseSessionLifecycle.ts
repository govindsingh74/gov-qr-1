import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../supabase';

// Supabase stops auto-refresh while the app is backgrounded; nudge it when
// the app comes back to the foreground and pause on the way out.
export function useSupabaseSessionLifecycle() {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });
    return () => subscription.remove();
  }, []);
}
