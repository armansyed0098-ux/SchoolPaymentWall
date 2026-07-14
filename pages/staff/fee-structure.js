import Head from 'next/head';
import { useEffect, useState } from 'react';
import StaffLayout from '../../components/StaffLayout';
import { supabase } from '../../lib/supabaseClient';
import { CLASSES, TERMS } from '../../lib/classes';
import { SCHOOL_NAME } from '../../lib/schoolConfig';

function cellKey(term, headId) {
  return `${term}::${headId}`;
}

function FeeStructurePage() {
  const [cls, setCls] = useState(CLASSES[0]);
  const [feeHeads, setFeeHeads] = useState([]);
  const [amounts, setAmounts] = useState({}); // cellKey -> amount string
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    supabase
      .from('fee_heads')
      .select('*')
      .order('name')
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        else setFeeHeads(data);
      });
  }, []);

  useEffect(() => {
    async function loadStructure() {
      setLoading(true);
      setMessage('');
      const { data, error: fetchError } = await supabase.from('fee_structure').select('*').eq('cls', cls);
      if (fetchError) {
        setError(fetchError.message);
        setLoading(false);
        return;
      }
      const map = {};
      for (const row of data) {
        map[cellKey(row.term, row.head_id)] = String(row.amount);
      }
      setAmounts(map);
      setLoading(false);
    }
    loadStructure();
  }, [cls]);

  function updateAmount(term, headId, value) {
    setAmounts((a) => ({ ...a, [cellKey(term, headId)]: value }));
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    setMessage('');
    const rows = [];
    for (const term of TERMS) {
      for (const head of feeHeads) {
        const raw = amounts[cellKey(term, head.id)];
        const amount = raw === undefined || raw === '' ? 0 : Number(raw);
        rows.push({ cls, term, head_id: head.id, amount });
      }
    }
    const { error: upsertError } = await supabase.from('fee_structure').upsert(rows, { onConflict: 'cls,term,head_id' });
    if (upsertError) {
      setError(upsertError.message);
    } else {
      setMessage('Fee structure saved.');
    }
    setSaving(false);
  }

  return (
    <>
      <Head>
        <title>{`Fee Structure · ${SCHOOL_NAME} Staff Portal`}</title>
      </Head>
      <h1>Fee Structure</h1>

      <div className="card">
        <div className="section-header">
          <div>
            <label htmlFor="cls" style={{ marginBottom: '0.15rem' }}>
              Class
            </label>
            <select id="cls" value={cls} onChange={(e) => setCls(e.target.value)} style={{ marginBottom: 0, minWidth: 140 }}>
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={handleSave} disabled={saving || loading || feeHeads.length === 0}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>

        {error && <p className="error-box">{error}</p>}
        {message && <p className="success-box">{message}</p>}

        {feeHeads.length === 0 ? (
          <p className="empty-state">No fee heads yet. Add rows to the fee_heads table to get started.</p>
        ) : loading ? (
          <p className="muted">Loading…</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fee Head</th>
                  {TERMS.map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {feeHeads.map((head) => (
                  <tr key={head.id}>
                    <td>{head.name}</td>
                    {TERMS.map((term) => (
                      <td key={term}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          style={{ marginBottom: 0, width: 110 }}
                          value={amounts[cellKey(term, head.id)] ?? ''}
                          onChange={(e) => updateAmount(term, head.id, e.target.value)}
                        />
                      </td>
                    ))}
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

export default function FeeStructure() {
  return (
    <StaffLayout>
      <FeeStructurePage />
    </StaffLayout>
  );
}
