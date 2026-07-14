import Head from 'next/head';
import { useEffect, useState } from 'react';
import StaffLayout from '../../components/StaffLayout';
import { supabase } from '../../lib/supabaseClient';
import { formatCurrency, formatDate } from '../../lib/format';
import { SCHOOL_NAME } from '../../lib/schoolConfig';

function LedgerPage() {
  const [totals, setTotals] = useState({ collected: 0, outstanding: 0 });
  const [classSummary, setClassSummary] = useState([]);
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');

    const [paymentsRes, classRes] = await Promise.all([
      supabase.from('payment_ledger').select('*').order('paid_at', { ascending: false }),
      supabase.from('class_collection_summary').select('*').order('cls'),
    ]);

    if (paymentsRes.error) {
      setError(paymentsRes.error.message);
    } else {
      setPayments(paymentsRes.data);
    }

    if (classRes.error) {
      setError((prev) => prev || classRes.error.message);
    } else {
      setClassSummary(classRes.data);
      const collected = classRes.data.reduce((sum, r) => sum + Number(r.collected || 0), 0);
      const outstanding = classRes.data.reduce((sum, r) => sum + Number(r.outstanding || 0), 0);
      setTotals({ collected, outstanding });
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredPayments = payments.filter((p) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      p.student_name.toLowerCase().includes(q) ||
      p.receipt_no.toLowerCase().includes(q) ||
      p.head_name.toLowerCase().includes(q) ||
      p.cls.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Head>
        <title>{`Ledger · ${SCHOOL_NAME} Staff Portal`}</title>
      </Head>
      <h1>Ledger &amp; Dashboard</h1>

      {error && <p className="error-box">{error}</p>}

      <div className="stat-grid">
        <div className="stat-tile stat-collected">
          <div className="stat-label">Total collected</div>
          <div className="stat-value">{formatCurrency(totals.collected)}</div>
        </div>
        <div className="stat-tile stat-outstanding">
          <div className="stat-label">Total outstanding</div>
          <div className="stat-value">{formatCurrency(totals.outstanding)}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Payments recorded</div>
          <div className="stat-value">{payments.length}</div>
        </div>
      </div>

      <div className="card">
        <h2>Class-wise collection</h2>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : classSummary.length === 0 ? (
          <p className="empty-state">No fee structure set up yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Collected</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {classSummary.map((c) => (
                  <tr key={c.cls}>
                    <td>{c.cls}</td>
                    <td>{formatCurrency(c.collected)}</td>
                    <td>{formatCurrency(c.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="section-header">
          <h2 style={{ margin: 0 }}>All payments</h2>
          <input
            style={{ maxWidth: 260, marginBottom: 0 }}
            placeholder="Search student, receipt, fee head…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : filteredPayments.length === 0 ? (
          <p className="empty-state">No payments recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Receipt No.</th>
                  <th>Date</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Term</th>
                  <th>Fee Head</th>
                  <th>Mode</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.receipt_no}</td>
                    <td>{formatDate(p.paid_at)}</td>
                    <td>{p.student_name}</td>
                    <td>
                      {p.cls}
                      {p.section ? ` ${p.section}` : ''}
                    </td>
                    <td>{p.term}</td>
                    <td>{p.head_name}</td>
                    <td>{p.mode}</td>
                    <td>{formatCurrency(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export default function StaffDashboard() {
  return (
    <StaffLayout>
      <LedgerPage />
    </StaffLayout>
  );
}
