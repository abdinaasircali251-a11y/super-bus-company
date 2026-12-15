import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData } from '../lib/useCompanyData';
import { fsAdd, fsDelete } from '../lib/data';
import { fmtDate, fmtMoney, todayISO } from '../lib/format';
import { branchName, type AdditionalPassenger, type Trip } from '../lib/types';
import { PageHeader, Modal, Confirm, Icon, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { db } from '../firebase';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';

interface FormState { tripId: string; pickupLocation: string; count: string; pricePer: string; date: string; notes: string }
const emptyForm = (): FormState => ({ tripId: '', pickupLocation: '', count: '', pricePer: '', date: todayISO(), notes: '' });

export default function Extras() {
  const { session } = useAuth();
  const { branch, writeBranch } = useScope();
  const data = useCompanyData();
  const toast = useToast();
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [err, setErr] = useState('');
  const [del, setDel] = useState<AdditionalPassenger | null>(null);
  const [busy, setBusy] = useState(false);

  const tripsById = useMemo(() => new Map(data.trips.map((t) => [t.id, t])), [data.trips]);

  const rows = useMemo(() =>
    [...data.extras].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [data.extras]);

  async function save() {
    const trip = tripsById.get(form.tripId);
    const count = Number(form.count);
    const price = Number(form.pricePer);
    if (!trip) { setErr('Dooro safarka'); return; }
    if (!form.pickupLocation.trim() || !(count > 0) || !(price >= 0)) {
      setErr('Buuxi pickup location, tirada iyo qiimaha'); return;
    }
    setBusy(true);
    try {
      const total = count * price;
      await fsAdd('additionalPassengers', {
        tripId: trip.id, branchId: trip.branchId, date: form.date || trip.date,
        pickupLocation: form.pickupLocation.trim(), count, pricePer: price, total,
        notes: form.notes,
      }, session);
      // Denormalise onto the trip + raise the finance amount due
      await updateDoc(doc(db!, 'trips', trip.id), { additionalRevenue: (trip.additionalRevenue || 0) + total });
      const fins = await getDocs(query(collection(db!, 'finances'), where('tripId', '==', trip.id)));
      for (const f of fins.docs) {
        const d = f.data();
        const due = (d.amountDue || 0) + total;
        await updateDoc(doc(db!, 'finances', f.id), {
          amountDue: due, remaining: due - (d.amountPaid || 0),
          status: due - (d.amountPaid || 0) <= 0 ? 'paid' : 'open',
        });
      }
      toast('Rakaabka dheeriga ah waa la keydiyay');
      setModal(false); setErr('');
    } catch (e: any) { setErr(e?.message || 'Khalad'); }
    finally { setBusy(false); }
  }

  async function remove(e: AdditionalPassenger) {
    setBusy(true);
    try {
      const trip = tripsById.get(e.tripId);
      await fsDelete('additionalPassengers', e.id, session, e.branchId);
      if (trip && db) {
        await updateDoc(doc(db, 'trips', trip.id), { additionalRevenue: Math.max(0, (trip.additionalRevenue || 0) - e.total) });
        const fins = await getDocs(query(collection(db, 'finances'), where('tripId', '==', trip.id)));
        for (const f of fins.docs) {
          const d = f.data();
          const due = Math.max(0, (d.amountDue || 0) - e.total);
          await updateDoc(doc(db, 'finances', f.id), {
            amountDue: due, remaining: due - (d.amountPaid || 0),
            status: due - (d.amountPaid || 0) <= 0 ? 'paid' : 'open',
          });
        }
      }
      toast('Waa la tirtiray');
      setDel(null);
    } catch (err: any) { toast(err?.message || 'Khalad', 'err'); }
    finally { setBusy(false); }
  }

  const set = (k: keyof FormState) => (e2: any) => setForm((f) => ({ ...f, [k]: e2.target.value }));
  const selTrip = tripsById.get(form.tripId);

  return (
    <>
      <PageHeader title="Rakaabka Dheeriga ah / Additional Passengers">
        <button className="btn" onClick={() => { setForm(emptyForm()); setErr(''); setModal(true); }} disabled={!writeBranch}>
          <Icon name="plus" size={15} /> Ku Dar Rakaab
        </button>
      </PageHeader>
      <BranchPicker />
      <div className="card">
        {data.loading ? <Spinner /> : rows.length === 0 ? <EmptyState text="Rakaab dheeri ah ma jiraan." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Taariikh</th><th>Safarka</th><th>Pickup</th>
                  <th className="num">Tirada</th><th className="num">Qiimo</th><th className="num">Wadarta</th>
                  {branch === 'all' && <th>Laanta</th>}<th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const t = tripsById.get(e.tripId);
                  return (
                    <tr key={e.id}>
                      <td>{fmtDate(e.date)}</td>
                      <td>{t ? `${t.busRegNo} — ${t.from}→${t.to}` : e.tripId.slice(0, 8)}</td>
                      <td>{e.pickupLocation}</td>
                      <td className="num">{e.count}</td>
                      <td className="num">{fmtMoney(e.pricePer)}</td>
                      <td className="num">{fmtMoney(e.total)}</td>
                      {branch === 'all' && <td>{branchName(e.branchId)}</td>}
                      <td><button className="icon-btn danger" onClick={() => setDel(e)}><Icon name="trash" size={15} /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title="Rakaab Dheeri ah" onClose={() => setModal(false)}>
          <div className="field">
            <label>Safarka *</label>
            <select value={form.tripId} onChange={set('tripId')}>
              <option value="">— Dooro safarka —</option>
              {data.trips.slice(0, 60).map((t: Trip) => (
                <option key={t.id} value={t.id}>
                  {fmtDate(t.date)} — {t.busRegNo} — {t.from} → {t.to} ({t.passengers} rakaab)
                </option>
              ))}
            </select>
            {selTrip && <span className="hint">Laanta: {branchName(selTrip.branchId)} · Nooca: {selTrip.category}</span>}
          </div>
          <div className="form-row">
            <div className="field"><label>Pickup Location *</label><input value={form.pickupLocation} onChange={set('pickupLocation')} placeholder="tus. Qardho" /></div>
            <div className="field"><label>Taariikh</label><input type="date" value={form.date} onChange={set('date')} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>Tirada Rakaabka *</label><input type="number" min="1" value={form.count} onChange={set('count')} /></div>
            <div className="field"><label>Qiimaha Rakaabkasta *</label><input type="number" min="0" step="0.5" value={form.pricePer} onChange={set('pricePer')} /></div>
          </div>
          <div className="field"><label>Faallo</label><input value={form.notes} onChange={set('notes')} /></div>
          <p><strong>Wadarta: </strong>{fmtMoney((Number(form.count) || 0) * (Number(form.pricePer) || 0))}</p>
          {err && <p className="error-text">{err}</p>}
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setModal(false)}>Jooji</button>
            <button className="btn" onClick={save} disabled={busy}>{busy ? 'Keydinaya...' : 'Keydi'}</button>
          </div>
        </Modal>
      )}

      {del && (
        <Confirm
          text={`Ma tirtiri doontaa ${del.count} rakaab oo laga qaaday ${del.pickupLocation} (${fmtMoney(del.total)})?`}
          onCancel={() => setDel(null)}
          onConfirm={() => remove(del)}
        />
      )}
    </>
  );
}
