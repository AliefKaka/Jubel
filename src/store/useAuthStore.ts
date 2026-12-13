import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile } from '../types/database';

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  initialize: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  profile: null,
  loading: true,

  initialize: async () => {
    if (!isSupabaseConfigured) {
      set({ session: null, user: null, profile: null, loading: false });
      return;
    }

    set({ loading: true });
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        set({ session, user: session.user });
        await get().refreshProfile();
      } else {
        set({ session: null, user: null, profile: null });
      }

      supabase.auth.onAuthStateChange(async (_event, nextSession) => {
        set({ session: nextSession, user: nextSession?.user ?? null });
        if (nextSession?.user) {
          await get().refreshProfile();
        } else {
          set({ profile: null });
        }
      });
    } catch (err) {
      console.error('Auth init error:', err);
    } finally {
      set({ loading: false });
    }
  },

  refreshProfile: async () => {
    const user = get().user;
    if (!user || !isSupabaseConfigured) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, kyc_status, balance, is_active')
      .eq('id', user.id)
      .single();
    if (data) set({ profile: data as Profile });
  },

  signOut: async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    set({ session: null, user: null, profile: null });
  },
}));
