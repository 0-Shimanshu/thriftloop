import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api';
import supabase from '../lib/supabaseClient';

const AuthContext = createContext(null);

const authCallbackUrl = () => `${window.location.origin}/auth/callback`;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async () => {
    try {
      const { data } = await api.get('/api/auth/me');
      setProfile(data.profile || data);
      return data.profile || data;
    } catch {
      setProfile(null);
      return null;
    }
  };

  const syncProfile = async () => {
    try {
      const { data } = await api.post('/api/auth/sync-profile');
      setProfile(data);
      return data;
    } catch {
      return fetchProfile();
    }
  };

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setUser(data.session?.user || null);
      if (data.session?.user) await syncProfile();
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      if (session?.user) {
        window.setTimeout(() => {
          syncProfile();
        }, 0);
      } else {
        setProfile(null);
      }
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const login = async (form) => {
    const { data } = await api.post('/api/auth/login', form);
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token
    });
    setUser(data.session.user);
    setProfile(data.profile || data.user);
    return data;
  };

  const register = async (form) => {
    const { data } = await api.post('/api/auth/register', form);
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token
    });
    setUser(data.session.user);
    setProfile(data.profile || data.user);
    return data;
  };

  const signInWithGoogle = async (nextPath = '/') => {
    window.localStorage.setItem('thriftloop_oauth_next', nextPath);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: authCallbackUrl(),
        queryParams: { prompt: 'select_account' }
      }
    });
    if (error) {
      window.localStorage.removeItem('thriftloop_oauth_next');
      throw error;
    }
  };

  const signInWithOtp = async (email, nextPath = '/') => {
    window.localStorage.setItem('thriftloop_oauth_next', nextPath);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: authCallbackUrl() }
    });
    if (error) {
      window.localStorage.removeItem('thriftloop_oauth_next');
      throw error;
    }
  };

  const signOut = async () => {
    await api.post('/api/auth/logout').catch(() => {});
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  const value = useMemo(() => ({
    user,
    profile,
    loading,
    login,
    register,
    signInWithGoogle,
    signInWithOtp,
    signOut,
    fetchProfile,
    syncProfile,
    isAdmin: profile?.role === 'admin'
  }), [user, profile, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
