import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData } from '../lib/useCompanyData';
import { fsAdd, fsUpdate, fsDelete, fsQuery } from '../lib/data';
import { classifyDeparture, fmtDate, fmtMoney, todayISO } from '../lib/format';
import { branchName, CITIES, type Trip, type BusCategory } from '../lib/types';
import { PageHeader, Modal, Confirm, Badge, Icon, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, deleteDoc, doc } from 'firebase/firestore';

const routeKey = (a: string, b: string) => [a, b].sort().join('↔');

interface FormState {
  date: string; busId: string; busRegNo: string;
  from: string; to: string; departTime: string;
  category: BusCategory | '';
  passengers: string; pricePerPassenger: string;
  notes: string;
}

const emptyForm = (): FormState => ({
  date: todayISO(), busId: '', busRegNo: '',
  from: '', to: '', departTime: '', category: '',
  passengers: '', pricePerPassenger: '', notes: '',
});

export default function Trips() {
  const { session } = useAuth();
  const { branch, writeBranch } = useScope();
  const data = useCompanyData();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [modal, setModal] = useState<null | 'new' | Trip>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [warn, setWarn] = useState('');
  const [del, setDel] = useState<Trip | null>(null);
  const [busy, setBusy] = useState(false);

  const canWrite = !!writeBranch;

  const suggestedPrice = useMemo(() => {
    if (!form.from || !form.to || !form.category) return null;
    const key = routeKey(form.from, form.to);
    const r = data.routes.find((x) => routeKey(x.from, x.to) === key && x.active !== false);
    if (!r) return null;
    return form.category === 'biriimo' ? r.biriimoPrice : r.sugintoPrice;
  }, [form.from, form.to, form.category, data.routes]);

  const filtered = useMemo(() => {
    let rows = data.trips;
    if (from || to) rows = rows.filter((t) => (!from || t.date >= from) && (!to || t.date <= to));
    if (search) {
      const s = search.toLowerCase();
      rows = rows.filter((t) =>
        t.busRegNo?.toLowerCase().includes(s) || t.from?.toLowerCase().includes(s) ||
        t.to?.toLowerCase().includes(s) || branchName(t.branchId).toLowerCase().includes(s));
    }
    return rows;
  }, [data.trips, search, from, to]);

  function openNew() {
    if (!writeBranch) { toast('Super Admin: marka hore dooro laan (chip-ka kore) ka hor inta aad safar diiwaangelin', 'err'); return; }
    setForm(emptyForm()); setWarn(''); setModal('new');
  }

  function openEdit(t: Trip) {
    setForm({
      date: t.date, busId: t.busId || '', busRegNo: t.busRegNo,
      from: t.from, to: t.to, departTime: t.departTime,
      category: t.category, passengers: String(t.passengers),
      pricePerPassenger: String(t.pricePerPassenger), notes: t.notes || '',
    });
    setWarn(''); setModal(t);
  }

  function onDepartTime(v: string) {
    const c = classifyDeparture(v);
    setWarn(c.warning || '');
    setForm((f) => ({ ...f, departTime: v, category: c.category || f.category }));
  }

  async function save() {
    const passengers = Number(form.passengers);
    const price = Number(form.pricePerPassenger);
    if (!form.date || !form.busRegNo.trim() || !form.from || !form.to || !form.departTime) {
      setWarn('Buuxi dhammaan fields-ka loo baahan yahay'); return;
    }
    if (form.from === form.to) { setWarn('Magaalada bixitaanka iyo imaatinku isku mid noqon ma karaan'); return; }
    if (!form.category) { setWarn('Waqti bixitaan aan sax ahayn — dooro Biriimo (5–6 AM) ama Sugunto (7+ AM)'); return; }
    if (!(passengers >= 0) || !(price >= 0)) { setWarn('Tirada rakaabka iyo qiimuhu waa inay 0 ama ka badan yihiin'); return; }

    setBusy(true);
    try {
      const payload = {
        branchId: modal === 'new' ? writeBranch! : (modal as Trip).branchId,
        date: form.date, busId: form.busId, busRegNo: form.busRegNo.trim().toUpperCase(),
        category: form.category as BusCategory,
        from: form.from, to: form.to, departTime: form.departTime,
        passengers, pricePerPassenger: price,
        passengerRevenue: passengers * price,
        notes: form.notes,
      };
      if (modal === 'new') {
        const tripId = await fsAdd('trips', { ...payload, additionalRevenue: 0 }, session);
        await syncFinance(tripId, payload.branchId, payload.passengerRevenue, form.date,
          `Safar ${form.from} → ${form.to}`);
      } else {
        const t = modal as Trip;
        await fsUpdate('trips', t.id, payload, session);
        await syncFinance(t.id, t.branchId, payload.passengerRevenue, form.date, `Safar ${form.from} → ${form.to}`);
      }
      toast('Safarka waa la keydiyay');
      setModal(null);
    } catch (e: any) {
      toast(e?.message || 'Khalad', 'err');
    } finally { setBusy(false); }
  }

  /** Keeps the finance ledger entry for a trip in sync (amountDue = main + extra revenue). */
  async function syncFinance(tripId: string, branchId: string, passengerRevenue: number, date: string, title: string) {
    if (!db) return;
    const snap = await getDocs(query(collection(db, 'finances'), where('tripId', '==', tripId)));
    const extra = data.extras.filter((e) => e.tripId === tripId).reduce((a, e) => a + (e.total || 0), 0);
    const due = passengerRevenue + extra;
    if (snap.empty) {
      await fsAdd('finances', {
        branchId, tripId, date, title,
        amountDue: due, amountPaid: 0, remaining: due, status: 'open',
      }, session);
    } else {
      const fin = snap.docs[0];
      const paid = fin.data().amountPaid || 0;
      await fsUpdate('finances', fin.id, {
        date, title, amountDue: due, remaining: due - paid,
        status: due - paid <= 0 ? 'paid' : 'open',
      }, session);
    }
  }

  async function removeTrip(t: Trip) {
    setBusy(true);
    try {
      if (db) {
        for (const col of ['additionalPassengers', 'finances', 'payments']) {
          const q = col === 'payments'
            ? query(collection(db, col), where('financeId', 'in', await financeIds(t.id)))
            : query(collection(db, col), where('tripId', '==', t.id));
          const snap = await getDocs(q);
          for (const d of snap.docs) await deleteDoc(doc(db, col, d.id));
        }
      }
      await fsDelete('trips', t.id, session, t.branchId);
      toast('Safarka iyo xogtiisii waa la tirtiray');
      setDel(null);
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
    finally { setBusy(false); }
  }

  async function financeIds(tripId: string): Promise<string[]> {
    const rows = await fsQuery('finances', where('tripId', '==', tripId));
    return rows.length ? rows.map((r) => r.id) : ['__none__'];
  }

  const set = (k: keyof FormState) => (e: any) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <>
      <PageHeader title="Safarrada / Trips">
        <button className="btn" onClick={openNew} disabled={!canWrite}>
          <Icon name="plus" size={15} /> Safar Cusub
        </button>
      </PageHeader>
      <BranchPicker />

      <div className="card">
        <div className="filters">
          <div className="search-box">
            <Icon name="search" size={15} />
            <input placeholder="Raadi bas / magaalo..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="field"><label>Laga bilaabo</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="field"><label>Ilaa</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        {data.loading ? <Spinner /> : filtered.length === 0 ? <EmptyState text="Safarro ma jiraan." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Taariikh</th><th>Bas</th><th>Nooca</th><th>Waddo</th><th>Waqti</th>
                  <th className="num">Rakaab</th><th className="num">Qiimo</th><th className="num">Dakhli</th>
                  {branch === 'all' && <th>Laanta</th>}<th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td>{fmtDate(t.date)}</td>
                    <td>{t.busRegNo}</td>
                    <td><Badge text={t.category === 'biriimo' ? 'Biriimo' : 'Sugunto'} tone={t.category === 'biriimo' ? 'gold' : 'blue'} /></td>
                    <td>{t.from} → {t.to}</td>
                    <td>{t.departTime}</td>
                    <td className="num">{t.passengers}</td>
                    <td className="num">{fmtMoney(t.pricePerPassenger)}</td>
                    <td className="num">{fmtMoney(t.passengerRevenue)}</td>
                    {branch === 'all' && <td>{branchName(t.branchId)}</td>}
                    <td>
                      <button className="icon-btn" onClick={() => openEdit(t)}><Icon name="edit" size={15} /></button>
                      <button className="icon-btn danger" onClick={() => setDel(t)}><Icon name="trash" size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title={modal === 'new' ? 'Safar Cusub' : 'Beddel Safarka'} onClose={() => setModal(null)} wide>
          <div className="form-row three">
            <div className="field"><label>Taariikh *</label><input type="date" value={form.date} onChange={set('date')} /></div>
            <div className="field">
              <label>Bas *</label>
              <select value={form.busId} onChange={(e) => {
                const b = data.buses.find((x) => x.id === e.target.value);
                setForm((f) => ({ ...f, busId: e.target.value, busRegNo: b?.regNo || f.busRegNo }));
              }}>
                <option value="">— Dooro —</option>
                {data.buses.map((b) => <option key={b.id} value={b.id}>{b.regNo} {b.name ? `(${b.name})` : ''}</option>)}
              </select>
            </div>
            <div className="field"><label>Reg No *</label><input value={form.busRegNo} onChange={set('busRegNo')} placeholder="BUS-001" /></div>
          </div>
          <div className="form-row three">
            <div className="field">
              <label>Meesha uu ka baxayo *</label>
              <select value={form.from} onChange={set('from')}>
                <option value="">— Dooro —</option>
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Meesha uu ku socdo *</label>
              <select value={form.to} onChange={set('to')}>
                <option value="">— Dooro —</option>
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field"><label>Waqti Bixitaan *</label><input type="time" value={form.departTime} onChange={(e) => onDepartTime(e.target.value)} /></div>
          </div>
          <div className="form-row three">
            <div className="field">
              <label>Nooca Baska *</label>
              <select value={form.category} onChange={set('category')}>
                <option value="">— Auto —</option>
                <option value="biriimo">Biriimo (5–6 AM)</option>
                <option value="sugunto">Sugunto (7+ AM)</option>
              </select>
              {suggestedPrice !== null && form.pricePerPassenger !== String(suggestedPrice) && (
                <span className="hint">Qiimaha waddada: {fmtMoney(suggestedPrice)} — <a href="#" onClick={(e) => { e.preventDefault(); setForm((f) => ({ ...f, pricePerPassenger: String(suggestedPrice) })); }}>isticmaal</a></span>
              )}
            </div>
            <div className="field"><label>Tirada Rakaabka *</label><input type="number" min="0" value={form.passengers} onChange={set('passengers')} /></div>
            <div className="field"><label>Qiimaha Rakaabkasta *</label><input type="number" min="0" step="0.5" value={form.pricePerPassenger} onChange={set('pricePerPassenger')} /></div>
          </div>
          <div className="field"><label>Faallo</label><input value={form.notes} onChange={set('notes')} /></div>
          <p>
            <strong>Dakhliga rakaabka: </strong>
            {fmtMoney((Number(form.passengers) || 0) * (Number(form.pricePerPassenger) || 0))}
          </p>
          {warn && <p className="warn-text" style={{ marginTop: 8 }}><Icon name="alert" size={13} /> {warn}</p>}
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setModal(null)}>Jooji</button>
            <button className="btn" onClick={save} disabled={busy}>{busy ? 'Keydinaya...' : 'Keydi'}</button>
          </div>
        </Modal>
      )}

      {del && (
        <Confirm
          text={`Ma tirtiri doontaa safarka ${del.busRegNo} (${del.from} → ${del.to}, ${fmtDate(del.date)})? Rakaabka dheeriga ah, diiwaanka maaliyadeed iyo lacagaha la xiriira waa la tirtiri doonaa.`}
          onCancel={() => setDel(null)}
          onConfirm={() => removeTrip(del)}
        />
      )}
    </>
  );
}
