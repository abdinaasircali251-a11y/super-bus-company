import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCollection, fsUpdate, fsDelete } from '../lib/data';
import { fmtDateTime } from '../lib/format';
import { branchName, type DeviceDoc, type BranchId } from '../lib/types';
import { PageHeader, Modal, Confirm, Badge, Icon, EmptyState, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { db } from '../firebase';
import { doc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { newPairingCode } from '../lib/device';

export default function Devices() {
  const { session } = useAuth();
  const { rows: devices, loading } = useCollection('devices', 'createdAt');
  const toast = useToast();
  const [pairOpen, setPairOpen] = useState(false);
  const [pairRole, setPairRole] = useState<'branch' | 'superadmin'>('branch');
  const [pairBranch, setPairBranch] = useState<BranchId>('garoowe');
  const [pairLabel, setPairLabel] = useState('');
  const [generated, setGenerated] = useState('');
  const [editDev, setEditDev] = useState<DeviceDoc | null>(null);
  const [del, setDel] = useState<DeviceDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function createCode() {
    if (!db) { setErr('Firestore ma diyaarsana'); return; }
    setBusy(true); setErr('');
    try {
      const code = newPairingCode(6);
      await setDoc(doc(db, 'pairingCodes', code), {
        code,
        role: pairRole,
        branchId: pairRole === 'branch' ? pairBranch : null,
        label: pairLabel || '',
        used: false,
        claimedBy: '',
        createdBy: session?.deviceId || '',
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromMillis(Date.now() + 24 * 3600 * 1000),
      });
      setGenerated(code);
    } catch (e: any) { setErr(e?.message || 'Khalad'); }
    finally { setBusy(false); }
  }

  async function toggleRevoke(d: DeviceDoc) {
    try {
      await fsUpdate('devices', d.id, { revoked: !d.revoked }, session);
      toast(d.revoked ? 'Aaladda waa la soo daayay' : 'Aaladda waa la joojiyay');
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
  }

  async function saveEdit() {
    if (!editDev) return;
    try {
      await fsUpdate('devices', editDev.id, {
        name: editDev.name,
        role: editDev.role,
        branchId: editDev.role === 'branch' ? editDev.branchId : null,
      }, session);
      toast('Aaladda waa la cusbooneysiiyay');
      setEditDev(null);
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
  }

  return (
    <>
      <PageHeader title="Aaladaha La Oggolaaday / Authorised Devices">
        <button className="btn" onClick={() => { setPairOpen(true); setGenerated(''); setErr(''); }}>
          <Icon name="plus" size={15} /> Aalad Cusub Oggolow
        </button>
      </PageHeader>
      <p className="hint" style={{ marginBottom: 12 }}>
        Code-ka aad abuurto waxaa aaladda cusub lagu gelayaa marka account-ka shirkaddu soo galo.
        Aalad laanta ah awood uma leh inay isu beddelo Super Admin — qofka laanta la siiyay wuxuu arkaa kaliya xogta laantiisa.
      </p>
      <div className="card">
        {loading ? <Spinner /> : devices.length === 0 ? <EmptyState text="Aalado ma jiraan." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Aaladda</th><th>Doorka</th><th>Laanta</th><th>La abuuray</th><th>Marcii ugu dambeysay</th><th>Xaalad</th><th></th></tr></thead>
              <tbody>
                {(devices as unknown as DeviceDoc[]).map((d) => (
                  <tr key={d.id}>
                    <td><Icon name="device" size={14} /> {d.name}</td>
                    <td><Badge text={d.role === 'superadmin' ? 'Super Admin' : 'Laan'} tone={d.role === 'superadmin' ? 'gold' : 'blue'} /></td>
                    <td>{d.role === 'branch' ? branchName(d.branchId) : '—'}</td>
                    <td>{fmtDateTime(d.createdAt)}</td>
                    <td>{fmtDateTime(d.lastSeen)}</td>
                    <td><Badge text={d.revoked ? 'Joojiyay' : 'Shaqeeya'} tone={d.revoked ? 'red' : 'green'} /></td>
                    <td>
                      <button className="icon-btn" onClick={() => setEditDev({ ...d })}><Icon name="edit" size={15} /></button>
                      <button className="icon-btn" onClick={() => toggleRevoke(d)}>
                        <Icon name={d.revoked ? 'check' : 'close'} size={15} />
                      </button>
                      {d.id !== session?.deviceId && (
                        <button className="icon-btn danger" onClick={() => setDel(d)}><Icon name="trash" size={15} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pairOpen && (
        <Modal title="Aalad Cusub Oggolow" onClose={() => setPairOpen(false)}>
          {generated ? (
            <div className="pair-box">
              <p>Kan waa code-ka — geli aaladda cusub markay Google account-ka ku galo:</p>
              <div className="big-code">{generated}</div>
              <p className="hint">Code-ku wuxuu shaqeeyaa hal mar oo wuxuu baaba'aa 24 saac gudahood. Mar dambe ma muujin doono.</p>
              <div className="form-actions" style={{ justifyContent: 'center' }}>
                <button className="btn" onClick={() => setPairOpen(false)}>Dhammaystir</button>
              </div>
            </div>
          ) : (
            <>
              <div className="field">
                <label>Doorka</label>
                <select value={pairRole} onChange={(e) => setPairRole(e.target.value as any)}>
                  <option value="branch">Laan (Branch)</option>
                  <option value="superadmin">Super Admin</option>
                </select>
              </div>
              {pairRole === 'branch' && (
                <div className="field">
                  <label>Laanta</label>
                  <select value={pairBranch} onChange={(e) => setPairBranch(e.target.value as BranchId)}>
                    <option value="garoowe">Garoowe</option>
                    <option value="boosaaso">Boosaaso</option>
                    <option value="gaalkacyo">Gaalkacyo</option>
                  </select>
                </div>
              )}
              <div className="field"><label>Magac (ikhtiyaari)</label><input value={pairLabel} onChange={(e) => setPairLabel(e.target.value)} placeholder="tus. Boosaaso Office PC" /></div>
              {err && <p className="error-text">{err}</p>}
              <div className="form-actions">
                <button className="btn ghost" onClick={() => setPairOpen(false)}>Jooji</button>
                <button className="btn" onClick={createCode} disabled={busy}>{busy ? 'Abuuraya...' : 'Abuur Code'}</button>
              </div>
            </>
          )}
        </Modal>
      )}

      {editDev && (
        <Modal title={`Beddel — ${editDev.name}`} onClose={() => setEditDev(null)}>
          <div className="field"><label>Magaca</label><input value={editDev.name} onChange={(e) => setEditDev({ ...editDev, name: e.target.value })} /></div>
          <div className="field">
            <label>Doorka</label>
            <select value={editDev.role} onChange={(e) => setEditDev({ ...editDev, role: e.target.value as any })}>
              <option value="branch">Laan (Branch)</option>
              <option value="superadmin">Super Admin</option>
            </select>
          </div>
          {editDev.role === 'branch' && (
            <div className="field">
              <label>Laanta</label>
              <select value={editDev.branchId || 'garoowe'} onChange={(e) => setEditDev({ ...editDev, branchId: e.target.value as BranchId })}>
                <option value="garoowe">Garoowe</option>
                <option value="boosaaso">Boosaaso</option>
                <option value="gaalkacyo">Gaalkacyo</option>
              </select>
            </div>
          )}
          <p className="hint">Isbeddelku wuxuu shaqaynayaa marka aaladdu markale soo galo (token cusub).</p>
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setEditDev(null)}>Jooji</button>
            <button className="btn" onClick={saveEdit}>Keydi</button>
          </div>
        </Modal>
      )}

      {del && (
        <Confirm
          text={`Ma tirtiri doontaa aaladda "${del.name}"? Codsiyadeeda cusub waa la diidi doonaa.`}
          onCancel={() => setDel(null)}
          onConfirm={async () => {
            try { await fsDelete('devices', del.id, session); toast('Aaladda waa la tirtiray'); setDel(null); }
            catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
          }}
        />
      )}
    </>
  );
}
