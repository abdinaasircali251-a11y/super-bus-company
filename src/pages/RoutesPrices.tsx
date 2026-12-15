import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCompanyData } from '../lib/useCompanyData';
import { fsAdd, fsUpdate, fsDelete } from '../lib/data';
import { fmtMoney } from '../lib/format';
import { ROUTE_PAIRS, type RoutePrice } from '../lib/types';
import { PageHeader, Modal, Confirm, Badge, Icon, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';

const pairKey = (a: string, b: string) => [a, b].sort().join('↔');

export default function RoutesPrices() {
  const { session } = useAuth();
  const data = useCompanyData();
  const toast = useToast();
  const [modal, setModal] = useState<null | RoutePrice>(null);
  const [biriimo, setBiriimo] = useState('');
  const [suginto, setSuginto] = useState('');
  const [del, setDel] = useState<RoutePrice | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  function routeFor(a: string, b: string): RoutePrice | undefined {
    const k = pairKey(a, b);
    return data.routes.find((r) => pairKey(r.from, r.to) === k);
  }

  async function save() {
    if (!modal) return;
    const bp = Number(biriimo); const sp = Number(suginto);
    if (!(bp >= 0) || !(sp >= 0)) { setErr('Qiimo sax ah geli'); return; }
    setBusy(true);
    try {
      await fsUpdate('routes', modal.id, { biriimoPrice: bp, sugintoPrice: sp }, session);
      toast('Qiimaha waa la cusbooneysiiyay');
      setModal(null); setErr('');
    } catch (e: any) { setErr(e?.message || 'Khalad'); }
    finally { setBusy(false); }
  }

  async function createRoute(a: string, b: string) {
    setBusy(true);
    try {
      await fsAdd('routes', { from: a, to: b, biriimoPrice: 0, sugintoPrice: 0, active: true }, session);
      toast('Waddada waa la abuuray — qiimaha hadda dejiya');
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Waddooyinka & Qiimaha / Routes & Prices" />
      <p className="hint" style={{ marginBottom: 12 }}>
        Qiimaha halkan lagu dejiyo ayaa otomaatig u soo baxa marka safar la samaynayo.
        Qiimaha safarku wuxuu ku kaydsamaa kaydkiisa — isbeddel mustaqbalka ah ma beddelo diiwaano hore.
      </p>
      <div className="card">
        {data.loading ? <Spinner /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Waddada</th><th className="num">Biriimo</th><th className="num">Sugunto</th><th>Xaalad</th><th></th></tr></thead>
              <tbody>
                {ROUTE_PAIRS.map(([a, b]) => {
                  const r = routeFor(a, b);
                  return (
                    <tr key={pairKey(a, b)}>
                      <td><strong>{a} ↔ {b}</strong></td>
                      {r ? (
                        <>
                          <td className="num">{fmtMoney(r.biriimoPrice)}</td>
                          <td className="num">{fmtMoney(r.sugintoPrice)}</td>
                          <td><Badge text={r.active !== false ? 'Furan' : 'Xiran'} tone={r.active !== false ? 'green' : 'red'} /></td>
                          <td>
                            <button className="btn sm" onClick={() => { setModal(r); setBiriimo(String(r.biriimoPrice)); setSuginto(String(r.sugintoPrice)); setErr(''); }}>
                              <Icon name="edit" size={13} /> Qiimaha
                            </button>
                            <button className="icon-btn danger" onClick={() => setDel(r)}><Icon name="trash" size={15} /></button>
                          </td>
                        </>
                      ) : (
                        <td colSpan={4}>
                          <button className="btn sm ghost" onClick={() => createRoute(a, b)} disabled={busy}>
                            <Icon name="plus" size={13} /> Abuur waddadan
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {data.routes.filter((r) => !ROUTE_PAIRS.some(([a, b]) => pairKey(a, b) === pairKey(r.from, r.to))).map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.from} ↔ {r.to}</strong></td>
                    <td className="num">{fmtMoney(r.biriimoPrice)}</td>
                    <td className="num">{fmtMoney(r.sugintoPrice)}</td>
                    <td><Badge text="Kale" tone="gray" /></td>
                    <td><button className="icon-btn danger" onClick={() => setDel(r)}><Icon name="trash" size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <Modal title={`Qiimaha — ${modal.from} ↔ ${modal.to}`} onClose={() => setModal(null)}>
          <div className="form-row">
            <div className="field"><label>Biriimo ($)</label><input type="number" min="0" step="0.5" value={biriimo} onChange={(e) => setBiriimo(e.target.value)} /></div>
            <div className="field"><label>Sugunto ($)</label><input type="number" min="0" step="0.5" value={suginto} onChange={(e) => setSuginto(e.target.value)} /></div>
          </div>
          {err && <p className="error-text">{err}</p>}
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setModal(null)}>Jooji</button>
            <button className="btn" onClick={save} disabled={busy}>Keydi</button>
          </div>
        </Modal>
      )}

      {del && (
        <Confirm
          text={`Ma tirtiri doontaa waddada ${del.from} ↔ ${del.to}?`}
          onCancel={() => setDel(null)}
          onConfirm={async () => {
            try { await fsDelete('routes', del.id, session); toast('Waa la tirtiray'); setDel(null); }
            catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
          }}
        />
      )}
    </>
  );
}
