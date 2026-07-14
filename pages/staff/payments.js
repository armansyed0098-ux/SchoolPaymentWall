import Head from 'next/head';
import { useEffect, useMemo, useState } from 'react';
import StaffLayout from '../../components/StaffLayout';
import Badge from '../../components/Badge';
import Receipt from '../../components/Receipt';
import { supabase } from '../../lib/supabaseClient';
import { PAYMENT_MODES } from '../../lib/classes';
import { formatCurrency } from '../../lib/format';
import { SCHOOL_NAME } from '../../lib/schoolConfig';

function PaymentsPage() {
  const [students, setStudents] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [dues, setDues] = useState([]);
  const [duesLoading, setDuesLoading] = useState(false);
  const [error, setError] = useState('');

  const [activeDue, setActiveDue] = useState(null); // the due row being paid
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState(PAYMENT_MODES[0]);
  const [saving, setSaving] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);

  useEffect(() => {
    supabase
      .from('students')
      .select('*')
      .order('cls')
      .order('name')
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        else setStudents(data);
      });
  }, []);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return students;
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => s.name.toLowerCase().includes(q) || s.cls.toLowerCase().includes(q));
  }, [students, studentSearch]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  async function loadDues(studentId) {
    setDuesLoading(true);
    setError('');
    setLastReceipt(null);
    const { data, error: fetchError } = await supabase
      .from('student_dues')
      .select('*')
      .eq('student_id', studentId)
      .order('term')
      .order('head_name');
    if (fetchError) setError(fetchError.message);
    else setDues(data);
    setDuesLoading(false);
  }

  function selectStudent(id) {
    setSelectedStudentId(id);
    setActiveDue(null);
    if (id) loadDues(id);
    else setDues([]);
  }

  function openPaymentForm(due) {
    setActiveDue(due);
    setAmount(due.remaining_amount > 0 ? String(due.remaining_amount) : '');
    setMode(PAYMENT_MODES[0]);
    setLastReceipt(null);
  }

  async function handleRecordPayment(e) {
    e.preventDefault();
    if (!activeDue || !selectedStudentId) return;
    setSaving(true);
    setError('');
    const { data, error: insertError } = await supabase
      .from('payments')
      .insert({
        student_id: selectedStudentId,
        term: activeDue.term,
        head_id: activeDue.head_id,
        amount: Number(amount),
        mode,
      })
      .select('*, students(name), fee_heads(name)')
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    setLastReceipt({
      receipt_no: data.receipt_no,
      student_name: data.students?.name,
      head_name: data.fee_heads?.name,
      term: data.term,
      mode: data.mode,
      paid_at: data.paid_at,
      amount: data.amount,
    });
    setActiveDue(null);
    await loadDues(selectedStudentId);
    setSaving(false);
  }

  return (
    <>
      <Head>
        <title>{`Record Payment · ${SCHOOL_NAME} Staff Portal`}</title>
      </Head>
      <h1>Record a Payment</h1>

      <div className="card">
        <h2>1. Find student</h2>
        <input placeholder="Search by name or class…" value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
        <select value={selectedStudentId} onChange={(e) => selectStudent(e.target.value)}>
          <option value="">Select a student…</option>
          {filteredStudents.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} — Class {s.cls}
              {s.section ? ` ${s.section}` : ''}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="error-box">{error}</p>}

      {selectedStudent && (
        <div className="card">
          <h2 style={{ marginBottom: '0.25rem' }}>
            2. Dues for {selectedStudent.name} (Class {selectedStudent.cls}
            {selectedStudent.section ? ` ${selectedStudent.section}` : ''})
          </h2>
          {duesLoading ? (
            <p className="muted">Loading dues…</p>
          ) : dues.length === 0 ? (
            <p className="empty-state">No fee structure set for this class yet. Set it up on the Fee Structure page.</p>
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
                    return (
                      <tr key={`${d.term}-${d.head_id}`}>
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
                            <button type="button" className="btn-small" onClick={() => openPaymentForm(d)}>
                              Record payment
                            </button>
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

      {activeDue && (
        <div className="card">
          <h2>
            3. Record payment — {activeDue.head_name} ({activeDue.term})
          </h2>
          <form onSubmit={handleRecordPayment} className="form-grid">
            <div>
              <label htmlFor="amount">Amount</label>
              <input
                id="amount"
                type="number"
                min="0.01"
                step="0.01"
                max={activeDue.remaining_amount}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="mode">Mode</label>
              <select id="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
              <button type="submit" disabled={saving}>
                {saving ? 'Recording…' : 'Confirm payment'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setActiveDue(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {lastReceipt && (
        <div className="card">
          <h2>Payment recorded</h2>
          <Receipt payment={lastReceipt} />
        </div>
      )}
    </>
  );
}

export default function Payments() {
  return (
    <StaffLayout>
      <PaymentsPage />
    </StaffLayout>
  );
}
