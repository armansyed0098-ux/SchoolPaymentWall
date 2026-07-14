import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../hooks/useAuth';

// Wraps a portal's pages: redirects to login if signed out, and away from
// the wrong portal if the signed-in user's role doesn't match. This is a
// UX convenience only -- the real access control lives in Postgres RLS.
export default function RoleGate({ allow, children }) {
  const { session, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      router.replace('/');
      return;
    }
    if (role !== allow) {
      router.replace(role === 'staff' ? '/staff' : '/parent');
    }
  }, [loading, session, role, allow, router]);

  if (loading || !session || role !== allow) {
    return (
      <div className="page-center">
        <p className="muted">Loading…</p>
      </div>
    );
  }

  return children;
}
