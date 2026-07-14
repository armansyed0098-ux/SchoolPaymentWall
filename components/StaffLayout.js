import Link from 'next/link';
import { useRouter } from 'next/router';
import RoleGate from './RoleGate';
import { useAuth } from '../hooks/useAuth';
import { SCHOOL_NAME } from '../lib/schoolConfig';

const LINKS = [
  { href: '/staff', label: 'Ledger' },
  { href: '/staff/students', label: 'Students' },
  { href: '/staff/fee-structure', label: 'Fee Structure' },
  { href: '/staff/payments', label: 'Record Payment' },
];

function StaffChrome({ children }) {
  const router = useRouter();
  const { session, signOut } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-title-block">
            <span className="app-title">{SCHOOL_NAME}</span>
            <span className="app-subtitle">Staff Portal</span>
          </div>
          <nav className="app-nav">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={router.pathname === l.href ? 'nav-link active' : 'nav-link'}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="app-header-user">
            <span className="muted small">{session?.user?.email}</span>
            <button type="button" className="btn-link" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}

export default function StaffLayout({ children }) {
  return (
    <RoleGate allow="staff">
      <StaffChrome>{children}</StaffChrome>
    </RoleGate>
  );
}
