import Head from 'next/head';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabaseClient';
import { SCHOOL_NAME } from '../lib/schoolConfig';

export default function Home() {
  const { session, role, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!loading && session && role) {
      router.replace(role === 'staff' ? '/staff' : '/parent');
    }
  }, [loading, session, role, router]);

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('sending');
    setErrorMsg('');
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
    if (error) {
      setStatus('error');
      setErrorMsg(error.message);
    } else {
      setStatus('sent');
    }
  }

  const stillResolving = loading || (session && role);

  return (
    <>
      <Head>
        <title>{`${SCHOOL_NAME} · Fee Portal`}</title>
      </Head>
      <div className="page-center">
        {stillResolving ? (
          <p className="muted">Loading…</p>
        ) : (
          <div className="auth-card">
            <h1>{SCHOOL_NAME}</h1>
            <p className="muted">Fee Management Portal</p>
            {status === 'sent' ? (
              <p className="success-box">
                Check <strong>{email}</strong> for a sign-in link. You can close this tab.
              </p>
            ) : (
              <form onSubmit={handleSubmit}>
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
                <button type="submit" disabled={status === 'sending'} style={{ width: '100%' }}>
                  {status === 'sending' ? 'Sending…' : 'Send magic link'}
                </button>
                {status === 'error' && <p className="error-box">{errorMsg}</p>}
              </form>
            )}
            <p className="small muted" style={{ marginTop: '1.25rem' }}>
              No password needed. Staff and parents both sign in here — you&apos;ll land on the
              right portal automatically.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
