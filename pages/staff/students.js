import Head from 'next/head';
import { useEffect, useState } from 'react';
import StaffLayout from '../../components/StaffLayout';
import { supabase } from '../../lib/supabaseClient';
import { CLASSES } from '../../lib/classes';
import { SCHOOL_NAME } from '../../lib/schoolConfig';

const EMPTY_FORM = {
  name: '',
  cls: CLASSES[0],
  section: '',
  roll: '',
  parent_name: '',
  parent_email: '',
  phone: '',
};

function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  async function loadStudents() {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from('students')
      .select('*')
      .order('cls')
      .order('name');
    if (fetchError) {
      setError(fetchError.message);
    } else {
      setStudents(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadStudents();
  }, []);

  function updateField(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const { error: insertError } = await supabase.from('students').insert({
      name: form.name.trim(),
      cls: form.cls,
      section: form.section.trim() || null,
      roll: form.roll.trim() || null,
      parent_name: form.parent_name.trim() || null,
      parent_email: form.parent_email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
    });
    if (insertError) {
      setError(insertError.message);
    } else {
      setForm(EMPTY_FORM);
      await loadStudents();
    }
    setSaving(false);
  }

  const filtered = students.filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.parent_email.toLowerCase().includes(q) ||
      (s.parent_name || '').toLowerCase().includes(q) ||
      s.cls.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <Head>
        <title>{`Students · ${SCHOOL_NAME} Staff Portal`}</title>
      </Head>
      <h1>Students</h1>

      <div className="card">
        <h2>Add a student</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div>
              <label htmlFor="name">Student name</label>
              <input id="name" required value={form.name} onChange={(e) => updateField('name', e.target.value)} />
            </div>
            <div>
              <label htmlFor="cls">Class</label>
              <select id="cls" value={form.cls} onChange={(e) => updateField('cls', e.target.value)}>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="section">Section</label>
              <input id="section" value={form.section} onChange={(e) => updateField('section', e.target.value)} placeholder="A" />
            </div>
            <div>
              <label htmlFor="roll">Roll number</label>
              <input id="roll" value={form.roll} onChange={(e) => updateField('roll', e.target.value)} />
            </div>
            <div>
              <label htmlFor="parent_name">Parent name</label>
              <input id="parent_name" value={form.parent_name} onChange={(e) => updateField('parent_name', e.target.value)} />
            </div>
            <div>
              <label htmlFor="parent_email">Parent email (login)</label>
              <input
                id="parent_email"
                type="email"
                required
                value={form.parent_email}
                onChange={(e) => updateField('parent_email', e.target.value)}
                placeholder="parent@example.com"
              />
            </div>
            <div>
              <label htmlFor="phone">Phone</label>
              <input id="phone" value={form.phone} onChange={(e) => updateField('phone', e.target.value)} />
            </div>
          </div>
          {error && <p className="error-box">{error}</p>}
          <button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Add student'}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="section-header">
          <h2 style={{ margin: 0 }}>All students ({students.length})</h2>
          <input
            style={{ maxWidth: 260, marginBottom: 0 }}
            placeholder="Search name, class, parent…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="empty-state">No students found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Class</th>
                  <th>Section</th>
                  <th>Roll</th>
                  <th>Parent</th>
                  <th>Parent email</th>
                  <th>Phone</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.cls}</td>
                    <td>{s.section || '—'}</td>
                    <td>{s.roll || '—'}</td>
                    <td>{s.parent_name || '—'}</td>
                    <td>{s.parent_email}</td>
                    <td>{s.phone || '—'}</td>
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

export default function Students() {
  return (
    <StaffLayout>
      <StudentsPage />
    </StaffLayout>
  );
}
