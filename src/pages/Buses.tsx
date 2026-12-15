import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData } from '../lib/useCompanyData';
import { fsAdd, fsUpdate, fsDelete } from '../lib/data';
import { branchName, type Bus } from '../lib/types';
import { PageHeader, Modal, Confirm, Badge, Icon, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';

interface FormState { regNo: string; name: string; category: string; status: string; notes: string }
const emptyForm = (): FormState => ({ regNo: '', name: '', category: '', status: 'active', notes: '' });

export default function Buses() {
  const { session } = useAuth();
  const { branch, writeBranch } = useScope();
  const data = useCompanyData();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<null | 'new' | Bus>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [err, setErr] = useState('');
  const [del, setDel] = useState<Bus | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    if (!search) return data.buses;
    const s = search.toLowerCase();
    return data.buses.filter((b) => b.regNo?.toLowerCase().includes(s) || b.name?.toLowerCase().includes(s));
  }, [data.buses, search]);

  async function save() {
    const regNo = form.regNo.trim().toUpperCase();
    if (!regNo) { setErr('Geli Registration Number-ka baska'); return; }
    const dup = data.buses.find((b) => b.regNo.toUpperCase() === regNo && (modal === 'new' || b.id !== (modal as Bus).id));
    if (dup) { setErr(`Baska ${regNo} horey ayaa loo diiwaangeliyay (${branchName(dup.branchId)})`); return; }
    setBusy(true);
    try {
      const payload = {
        regNo, name: form.name.trim(), category: form.category || null,
        status: form.status, notes: form.notes,
      };
      if (modal === 'new') {
        if (!writeBranch) { toast('Dooro laan marka hore', 'err'); setBusy(false); return; }
        await fsAdd('buses', { ...payload, branchId: writeBranch }, session);
      } else {
        await fsUpdate('buses', (modal as Bus).id, payload, session);
      }
      toast('Baska waa la keydiyay');
      setModal(null); setErr('');
    } catch (e: any) { setErr(e?.message || 'Khalad'); }
    finally { setBusy(false); }
  }

  const set = (k: keyof FormState) => (e: any) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <PageHeader title="Basaska / Buses">
        <button className="btn" onClick={() => { setForm(emptyForm()); setErr(''); setModal('new'); }} disabled={!writeBranch}>
          <Icon name="plus" size={15} /> Bas Cusub
        </button>
      </PageHeader>
      <BranchPicker />
      <div className="card">
        <div className="filters">
          <div className="search-box">
            <Icon name="search" size={15} />
            <input placeholder="Raadi bas..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {data.loading ? <Spinner /> : filtered.length === 0 ? <EmptyState text="Basas ma jiraan." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr><th>Reg No</th><th>Magaca</th><th>Nooca</th><th>Xaalad</th>{branch === 'all' && <th>Laanta</th>}<th>Faallo</th><th></th></tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.regNo}</strong></td>
                    <td>{b.name || '—'}</td>
                    <td>{b.category ? <Badge text={b.category === 'biriimo' ? 'Biriimo' : 'Sugunto'} tone={b.category === 'biriimo' ? 'gold' : 'blue'} /> : '—'}</td>
                    <td><Badge text={b.status === 'active' ? 'Shaqeeya' : b.status === 'maintenance' ? 'Dayactir' : 'Joosiyay'} tone={b.status === 'active' ? 'green' : b.status === 'maintenance' ? 'gold' : 'red'} /></td>
                    {branch === 'all' && <td>{branchName(b.branchId)}</td>}
                    <td>{b.notes || '—'}</td>
                    <td>
                      <button className="icon-btn" onClick={() => {
                        setForm({ regNo: b.regNo, name: b.name || '', category: b.category || '', status: b.status, notes: b.notes || '' });
                        setErr(''); setModal(b);
                      }}><Icon name="edit" size={15} /></button>
                      <button className="icon-btn danger" onClick={() => setDel(b)}><Icon name="trash" size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title={modal === 'new' ? 'Bas Cusub' : `Beddel ${form.regNo}`} onClose={() => setModal(null)}>
          <div className="field"><label>Registration Number *</label><input value={form.regNo} onChange={set('regNo')} placeholder="BUS-001" /></div>
          <div className="field"><label>Magaca / ID</label><input value={form.name} onChange={set('name')} /></div>
          <div className="form-row">
            <div className="field">
              <label>Nooca (ikhtiyaari)</label>
              <select value={form.category} onChange={set('category')}>
                <option value="">—</option><option value="biriimo">Biriimo</option><option value="sugunto">Sugunto</option>
              </select>
            </div>
            <div className="field">
              <label>Xaalad</label>
              <select value={form.status} onChange={set('status')}>
                <option value="active">Shaqeeya</option><option value="maintenance">Dayactir</option><option value="inactive">Joosiyay</option>
              </select>
            </div>
          </div>
          <div className="field"><label>Faallo</label><input value={form.notes} onChange={set('notes')} /></div>
          {err && <p className="error-text">{err}</p>}
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setModal(null)}>Jooji</button>
            <button className="btn" onClick={save} disabled={busy}>{busy ? 'Keydinaya...' : 'Keydi'}</button>
          </div>
        </Modal>
      )}

      {del && (
        <Confirm
          text={`Ma tirtiri doontaa baska ${del.regNo}?`}
          onCancel={() => setDel(null)}
          onConfirm={async () => {
            setBusy(true);
            try { await fsDelete('buses', del.id, session, del.branchId); toast('Baska waa la tirtiray'); setDel(null); }
            catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
            finally { setBusy(false); }
          }}
        />
      )}
    </>
  );
}
