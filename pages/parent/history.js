import Head from 'next/head';
import { useEffect, useState } from 'react';
import ParentLayout from '../../components/ParentLayout';
import Receipt from '../../components/Receipt';
import { supabase } from '../../lib/supabaseClient';
import { SCHOOL_NAME } from '../../lib/schoolConfig';

function HistoryPage() {
  const [children, setChildren] = useState([]);
  const [selectedId, setSelectedId] = useState('all');
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [studentsRes, paymentsRes] = await Promise.all([
        supabase.from('students').select('*').order('name'),
        supabase.from('payment_ledger').select('*').order('paid_at', { ascending: false }),
      ]);
      if (studentsRes.error) setError(studentsRes.error.message);
      else setChildren(studentsRes.data);

      if (paymentsRes.error) setError((prev) => prev || paymentsRes.error.message);
      else setPayments(paymentsRes.data);

      setLoading(false);
    }
    loadData();
  }, []);

  const filtered = selectedId === 'all' ? payments : payments.filter((p) => p.student_id === selectedId);

  return (
    <>
      <Head>
        <title>{`Payment History · ${SCHOOL_NAME} Parent Portal`}</title>
      </Head>
      <h1>Payment History</h1>

      {error && <p className="error-box">{error}</p>}

      {children.length > 1 && (
        <div className="card">
          <label htmlFor="child">Child</label>
          <select id="child" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
            <option value="all">All children</option>
            {children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — Class {c.cls}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : filtered.length === 0 ? (
        <p className="empty-state">No payments recorded yet.</p>
      ) : (
        <div>
          {filtered.map((p) => (
            <Receipt key={p.id} payment={p} />
          ))}
        </div>
      )}
    </>
  );
}

export default function ParentHistory() {
  return (
    <ParentLayout>
      <HistoryPage />
    </ParentLayout>
  );
}
