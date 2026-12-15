import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData } from '../lib/useCompanyData';
import { fsAdd } from '../lib/data';
import { fmtDate, fmtMoney, todayISO } from '../lib/format';
import { branchName, type Finance } from '../lib/types';
import { PageHeader, Modal, Badge, Icon, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { db } from '../firebase';
import { runTransaction, doc, collection } from 'firebase/firestore';

export default function Finances() {
  const { session } = useAuth();
  const { branch, writeBranch } = useScope();
  const data = useCompanyData();
  const toast = useToast();

  const [payFor, setPayFor] = useState<Finance | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payDesc, setPayDesc] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [fTitle, setFTitle] = useState('');
  const [fDue, setFDue] = useState('');
  const [fDate, setFDate] = useState(todayISO());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() =>
    [...data.finances].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [data.finances]);

  const totals = useMemo(() => rows.reduce(
    (a, f) => ({ due: a.due + (f.amountDue || 0), paid: a.paid + (f.amountPaid || 0), rem: a.rem + (f.remaining || 0) }),
    { due: 0, paid: 0, rem: 0 },
  ), [rows]);

  /** Payment recorded inside a transaction — can't double-count. */
  async function recordPayment() {
    if (!payFor || !db) return;
    const amount = Number(payAmount);
    if (!(amount > 0)) { setErr('Geli lacag sax ah'); return; }
    setBusy(true);
    try {
      const finRef = doc(db, 'finances', payFor.id);
      const payRef = doc(collection(db, 'payments'));
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(finRef);
        if (!snap.exists()) throw new Error('Diiwaanka ma jiro');
        const d = snap.data();
        const remaining = Number(d.amountDue || 0) - Number(d.amountPaid || 0);
        if (amount > remaining + 0.001) throw new Error(`Lacagtu waa ka badan haraaga (${fmtMoney(remaining)})`);
        const paid = (d.amountPaid || 0) + amount;
        tx.update(finRef, {
          amountPaid: paid,
          remaining: (d.amountDue || 0) - paid,
          status: (d.amountDue || 0) - paid <= 0.001 ? 'paid' : 'open',
        });
        tx.set(payRef, {
          financeId: payFor.id, branchId: payFor.branchId,
          date: payDate, amount, description: payDesc || payFor.title,
          deviceId: session?.deviceId || '', deviceName: session?.deviceName || '',
          createdAt: new Date(),
        });
      });
      await fsAdd('activityLogs', {
        action: 'payment', collection: 'payments', docId: payRef.id,
        branchId: payFor.branchId,
        detail: `payment=${amount} financeId=${payFor.id}`,
      }, session);
      toast(`Lacagta ${fmtMoney(amount)} waa la diiwaangeliyay`);
      setPayFor(null); setPayAmount(''); setPayDesc(''); setErr('');
    } catch (e: any) { setErr(e?.message || 'Khalad'); }
    finally { setBusy(false); }
  }

  async function addManual() {
    const due = Number(fDue);
    if (!fTitle.trim() || !(due > 0)) { setErr('Geli cinwaanka iyo lacagta'); return; }
    if (!writeBranch) { toast('Dooro laan marka hore', 'err'); return; }
    setBusy(true);
    try {
      await fsAdd('finances', {
        branchId: writeBranch, title: fTitle.trim(), date: fDate,
        amountDue: due, amountPaid: 0, remaining: due, status: 'open',
      }, session);
      toast('Diiwaanka waa la keydiyay');
      setAddOpen(false); setFTitle(''); setFDue(''); setErr('');
    } catch (e: any) { setErr(e?.message || 'Khalad'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Maaliyadda / Amounts Due">
        <button className="btn" onClick={() => { setAddOpen(true); setErr(''); }} disabled={!writeBranch}>
          <Icon name="plus" size={15} /> Deyn Cusub
        </button>
      </PageHeader>
      <BranchPicker />

      <div className="grid cols-3" style={{ marginBottom: 14 }}>
        <div className="stat-card"><div><div className="stat-label">Wadarta La Filayo</div><div className="stat-value">{fmtMoney(totals.due)}</div></div></div>
        <div className="stat-card tone-green"><div><div className="stat-label">La Bixiyay</div><div className="stat-value">{fmtMoney(totals.paid)}</div></div></div>
        <div className="stat-card tone-red"><div><div className="stat-label">Haraaga</div><div className="stat-value">{fmtMoney(totals.rem)}</div></div></div>
      </div>

      <div className="card">
        {data.loading ? <Spinner /> : rows.length === 0 ? <EmptyState text="Diiwaano maaliyadeed ma jiraan. Safar kasta oo aad samayso wuxuu si otomaatig ah u abuuraa diiwaan." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Taariikh</th><th>Cinwaan</th>
                  <th className="num">La Filayo</th><th className="num">La Bixiyay</th><th className="num">Haraaga</th>
                  <th>Xaalad</th>{branch === 'all' && <th>Laanta</th>}<th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f.id}>
                    <td>{fmtDate(f.date)}</td>
                    <td>{f.title}</td>
                    <td className="num">{fmtMoney(f.amountDue)}</td>
                    <td className="num">{fmtMoney(f.amountPaid)}</td>
                    <td className="num">{fmtMoney(f.remaining)}</td>
                    <td><Badge text={f.status === 'paid' ? 'La dhammeeyay' : 'Furan'} tone={f.status === 'paid' ? 'green' : 'gold'} /></td>
                    {branch === 'all' && <td>{branchName(f.branchId)}</td>}
                    <td>
                      {f.status !== 'paid' && (
                        <button className="btn sm green" onClick={() => { setPayFor(f); setPayDate(todayISO()); setErr(''); }}>
                          <Icon name="money" size={13} /> Bixi
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {payFor && (
        <Modal title={`Bixi Lacag — ${payFor.title}`} onClose={() => setPayFor(null)}>
          <p className="hint" style={{ marginBottom: 12 }}>
            La filayo: {fmtMoney(payFor.amountDue)} · La bixiyay: {fmtMoney(payFor.amountPaid)} ·
            <strong> Haraaga: {fmtMoney(payFor.amountDue - payFor.amountPaid)}</strong>
          </p>
          <div className="form-row">
            <div className="field"><label>Lacagta *</label><input type="number" min="0.01" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} autoFocus /></div>
            <div className="field"><label>Taariikh</label><input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} /></div>
          </div>
          <div className="field"><label>Sharaxaad</label><input value={payDesc} onChange={(e) => setPayDesc(e.target.value)} /></div>
          {err && <p className="error-text">{err}</p>}
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setPayFor(null)}>Jooji</button>
            <button className="btn green" onClick={recordPayment} disabled={busy}>{busy ? 'Diiwaangelinaya...' : 'Diiwaangeli Lacagta'}</button>
          </div>
        </Modal>
      )}

      {addOpen && (
        <Modal title="Deyn / Diiwaan Maaliyadeed Cusub" onClose={() => setAddOpen(false)}>
          <div className="field"><label>Cinwaan *</label><input value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="tus. Dayactir bas BUS-003" /></div>
          <div className="form-row">
            <div className="field"><label>Lacagta La Filayo *</label><input type="number" min="0" value={fDue} onChange={(e) => setFDue(e.target.value)} /></div>
            <div className="field"><label>Taariikh</label><input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} /></div>
          </div>
          {err && <p className="error-text">{err}</p>}
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setAddOpen(false)}>Jooji</button>
            <button className="btn" onClick={addManual} disabled={busy}>Keydi</button>
          </div>
        </Modal>
      )}
    </>
  );
}
