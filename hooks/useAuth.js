import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

// session: undefined = still checking, null = signed out, object = signed in
// role: undefined = still resolving, 'staff' | 'parent' once known
export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined);
  const [role, setRole] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === undefined) return;
    if (session === null) {
      setRole(undefined);
      return;
    }
    let cancelled = false;
    setRole(undefined);
    (async () => {
      const email = session.user.email.toLowerCase();
      const { data, error } = await supabase.from('staff').select('email').ilike('email', email).maybeSingle();
      if (cancelled) return;
      if (error) {
        console.error('Failed to resolve staff/parent role:', error.message);
        setRole('parent');
        return;
      }
      setRole(data ? 'staff' : 'parent');
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const loading = session === undefined || (session !== null && role === undefined);

  return (
    <AuthContext.Provider value={{ session: session ?? null, role: role ?? null, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
