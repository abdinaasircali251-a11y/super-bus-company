import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData } from '../lib/useCompanyData';
import { fsAdd } from '../lib/data';
import { fmtDate, fmtMoney } from '../lib/format';
import { branchName, type Payment } from '../lib/types';
import { PageHeader, Confirm, Icon, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { db } from '../firebase';
import { runTransaction, doc } from 'firebase/firestore';

export default function Payments() {
  const { session } = useAuth();
  const { branch, isAdmin } = useScope();
  const data = useCompanyData();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [del, setDel] = useState<Payment | null>(null);
  const [, setBusy] = useState(false);

  const finById = useMemo(() => new Map(data.finances.map((f) => [f.id, f])), [data.finances]);

  const rows = useMemo(() => {
    let r = [...data.payments].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (search) {
      const s = search.toLowerCase();
      r = r.filter((p) => p.description?.toLowerCase().includes(s) || p.deviceName?.toLowerCase().includes(s));
    }
    return r;
  }, [data.payments, search]);

  /** Delete a payment and restore the balance on the finance record — transaction. */
  async function remove(p: Payment) {
    if (!db) return;
    const fdb = db;
    setBusy(true);
    try {
      await runTransaction(fdb, async (tx) => {
        const finRef = doc(fdb, 'finances', p.financeId);
        const snap = await tx.get(finRef);
        if (snap.exists()) {
          const d = snap.data();
          const paid = Math.max(0, (d.amountPaid || 0) - p.amount);
          tx.update(finRef, {
            amountPaid: paid,
            remaining: (d.amountDue || 0) - paid,
            status: 'open',
          });
        }
        tx.delete(doc(fdb, 'payments', p.id));
      });
      await fsAdd('activityLogs', {
        action: 'delete', collection: 'payments', docId: p.id,
        branchId: p.branchId, detail: `deleted payment amount=${p.amount} financeId=${p.financeId}`,
      }, session);
      toast('Lacagta waa la tirtiray — haraagii waa la soo celiyay');
      setDel(null);
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
    finally { setBusy(false); }
  }

  const total = rows.reduce((a, p) => a + (p.amount || 0), 0);

  return (
    <>
      <PageHeader title="Lacagaha La Bixiyay / Payments">
        <span className="hint">Wadarta: <strong>{fmtMoney(total)}</strong></span>
      </PageHeader>
      <BranchPicker />
      <div className="card">
        <div className="filters">
          <div className="search-box">
            <Icon name="search" size={15} />
            <input placeholder="Raadi lacag..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {data.loading ? <Spinner /> : rows.length === 0 ? <EmptyState text="Lacag bixin ma jirto." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Taariikh</th><th>Sharaxaad</th><th className="num">Lacagta</th>
                  <th>Aaladda</th>{branch === 'all' && <th>Laanta</th>}{isAdmin && <th></th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const fin = finById.get(p.financeId);
                  return (
                    <tr key={p.id}>
                      <td>{fmtDate(p.date)}</td>
                      <td>{p.description || fin?.title || '—'}</td>
                      <td className="num">{fmtMoney(p.amount)}</td>
                      <td className="hint">{p.deviceName || '—'}</td>
                      {branch === 'all' && <td>{branchName(p.branchId)}</td>}
                      {isAdmin && (
                        <td><button className="icon-btn danger" onClick={() => setDel(p)}><Icon name="trash" size={15} /></button></td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {del && (
        <Confirm
          text={`Ma tirtiri doontaa lacagtan ${fmtMoney(del.amount)}? Haraaga diiwaanka maaliyadeed waa la soo celin doonaa.`}
          onCancel={() => setDel(null)}
          onConfirm={() => remove(del)}
        />
      )}
    </>
  );
}
