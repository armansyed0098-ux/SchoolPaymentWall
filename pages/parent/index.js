import Head from 'next/head';
import { useEffect, useState } from 'react';
import ParentLayout from '../../components/ParentLayout';
import Badge from '../../components/Badge';
import { supabase } from '../../lib/supabaseClient';
import { initiateOnlinePayment } from '../../lib/payments';
import { formatCurrency } from '../../lib/format';
import { SCHOOL_NAME } from '../../lib/schoolConfig';

function DuesPage() {
  const [children, setChildren] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [dues, setDues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [duesLoading, setDuesLoading] = useState(false);
  const [error, setError] = useState('');
  const [payMessages, setPayMessages] = useState({}); // rowKey -> message

  useEffect(() => {
    async function loadChildren() {
      setLoading(true);
      const { data, error: fetchError } = await supabase.from('students').select('*').order('name');
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setChildren(data);
        if (data.length > 0) setSelectedId(data[0].id);
      }
      setLoading(false);
    }
    loadChildren();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    async function loadDues() {
      setDuesLoading(true);
      const { data, error: fetchError } = await supabase
        .from('student_dues')
        .select('*')
        .eq('student_id', selectedId)
        .order('term')
        .order('head_name');
      if (fetchError) setError(fetchError.message);
      else setDues(data);
      setDuesLoading(false);
    }
    loadDues();
  }, [selectedId]);

  const selectedChild = children.find((c) => c.id === selectedId);

  async function handlePayNow(due) {
    const key = `${due.term}::${due.head_id}`;
    const result = await initiateOnlinePayment(due.student_id, due.term, due.head_id, due.remaining_amount);
    setPayMessages((m) => ({ ...m, [key]: result.message }));
  }

  return (
    <>
      <Head>
        <title>{`Dues · ${SCHOOL_NAME} Parent Portal`}</title>
      </Head>
      <h1>Fee Dues</h1>

      {error && <p className="error-box">{error}</p>}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : children.length === 0 ? (
        <p className="empty-state">No student is linked to this email yet. Please contact the school office.</p>
      ) : (
        <>
          {children.length > 1 && (
            <div className="card">
              <label htmlFor="child">Child</label>
              <select id="child" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — Class {c.cls}
                    {c.section ? ` ${c.section}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedChild && (
            <div className="card">
              <h2 style={{ marginBottom: '0.25rem' }}>
                {selectedChild.name} — Class {selectedChild.cls}
                {selectedChild.section ? ` ${selectedChild.section}` : ''}
              </h2>
              <p className="muted small">Roll no. {selectedChild.roll || '—'}</p>

              {duesLoading ? (
                <p className="muted">Loading dues…</p>
              ) : dues.length === 0 ? (
                <p className="empty-state">No fee structure published for this class yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Term</th>
                        <th>Fee Head</th>
                        <th>Due</th>
                        <th>Paid</th>
                        <th>Remaining</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {dues.map((d) => {
                        const remaining = Number(d.remaining_amount);
                        const status = remaining <= 0 ? 'paid' : Number(d.paid_amount) > 0 ? 'partial' : 'due';
                        const key = `${d.term}::${d.head_id}`;
                        return (
                          <tr key={key}>
                            <td>{d.term}</td>
                            <td>{d.head_name}</td>
                            <td>{formatCurrency(d.due_amount)}</td>
                            <td>{formatCurrency(d.paid_amount)}</td>
                            <td>{formatCurrency(Math.max(remaining, 0))}</td>
                            <td>
                              <Badge status={status}>{status === 'paid' ? 'Paid' : status === 'partial' ? 'Partially paid' : 'Due'}</Badge>
                            </td>
                            <td>
                              {remaining > 0 && (
                                <div className="pay-now-wrap">
                                  <button type="button" className="btn-small btn-disabled-look" onClick={() => handlePayNow(d)}>
                                    Pay Now
                                  </button>
                                  {payMessages[key] && <span className="pay-now-message">{payMessages[key]}</span>}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function ParentDues() {
  return (
    <ParentLayout>
      <DuesPage />
    </ParentLayout>
  );
}
