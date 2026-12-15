import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fsGetAll, fsRestore, fsAdd } from '../lib/data';
import { PageHeader, Confirm, Icon } from '../components/ui';
import { useToast } from '../context/ToastContext';

const COLLECTIONS = ['trips', 'additionalPassengers', 'buses', 'finances', 'payments', 'routes', 'devices', 'activityLogs', 'settings'];

export default function Backup() {
  const { session } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [restoreFile, setRestoreFile] = useState<{ name: string; data: Record<string, any[]> } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function doBackup() {
    setBusy(true);
    try {
      const out: Record<string, any[]> = {};
      for (const col of COLLECTIONS) out[col] = await fsGetAll(col);
      const payload = {
        app: 'super-bus-company', version: 1,
        createdAt: new Date().toISOString(),
        by: session?.deviceName || session?.deviceId,
        data: out,
      };
      const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `superbus-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      const count = Object.values(out).reduce((n, r) => n + r.length, 0);
      await fsAdd('activityLogs', {
        action: 'backup', collection: 'backups', docId: '-',
        detail: `backup created: ${count} documents`,
      }, session);
      toast(`Backup waa la soo dejiyay — ${count} diiwaan`);
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
    finally { setBusy(false); }
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?.app !== 'super-bus-company' || typeof parsed?.data !== 'object') {
          toast('Faylkan ma aha backup sax ah oo SUPER Bus ah', 'err'); return;
        }
        setRestoreFile({ name: f.name, data: parsed.data });
      } catch { toast('Faylka lama akhriyi karo', 'err'); }
    };
    reader.readAsText(f);
    e.target.value = '';
  }

  async function doRestore() {
    if (!restoreFile) return;
    setBusy(true);
    try {
      let total = 0;
      for (const col of COLLECTIONS) {
        const rows = restoreFile.data[col];
        if (Array.isArray(rows) && rows.length) total += await fsRestore(col, rows);
      }
      await fsAdd('activityLogs', {
        action: 'restore', collection: 'backups', docId: '-',
        detail: `restored ${total} documents from ${restoreFile.name}`,
      }, session);
      toast(`Restore waa dhammaaday — ${total} diiwaan`);
      setRestoreFile(null);
    } catch (e: any) { toast(e?.message || 'Khalad', 'err'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Kayd-saar & Soo-celinta / Backup & Recovery" />
      <div className="grid cols-2">
        <div className="card">
          <h3><Icon name="download" size={16} /> Kayd-saar (Backup)</h3>
          <p className="hint" style={{ margin: '8px 0 14px', lineHeight: 1.6 }}>
            Wuxuu soo dejinayaa fayl JSON ah oo leh dhammaan diiwaanada shirkadda
            (safarro, basas, rakaab, lacag, qiimo, aalado, logs). Faylka meel ammaan ah kaydso —
            wuxuu xambaarsan yahay xogta shirkadda oo dhan. Si otomaatig ah ma beddelo xogtan.
          </p>
          <button className="btn" onClick={doBackup} disabled={busy}>
            <Icon name="backup" size={15} /> {busy ? 'Wuu shaqaynayaa...' : 'Soo Deji Backup'}
          </button>
        </div>
        <div className="card">
          <h3><Icon name="upload" size={16} /> Soo-celi (Restore)</h3>
          <p className="hint" style={{ margin: '8px 0 14px', lineHeight: 1.6 }}>
            Soo kici fayl backup ah si aad u soo celiso diiwaanada. Diiwaanada leh isla
            ID-yada ayaa la cusbooneysiinayaa (overwrite) — hannaankan waa lama huraan,
            marka xaqiiji ka hor.
          </p>
          <input ref={fileRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={pickFile} />
          <button className="btn red" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Icon name="upload" size={15} /> Dooro Fayl Backup
          </button>
        </div>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <h3>Tilmaan / How it works</h3>
        <ul style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.9, paddingLeft: 18 }}>
          <li>Backup-ku wuxuu akhriyaa dhammaan collections-ka Firestore oo fayl JSON ah ka dhigaa kombuyuutarkaaga.</li>
          <li>Kaydso faylka meel ammaan ah (USB, Google Drive gaar ah) — xogta maaliyadeed ayaa ku jirta.</li>
          <li>Restore-ku wuxuu ku qorayaa (merge by ID) — duplikaad lama abuuro, laakiin wuu beddelaa xogta jirta.</li>
          <li>Labadii hannaanba wuxuu ku diiwaan gala activity log-ka (cida samaysay iyo goorma).</li>
          <li>Kaliya aalado Super Admin ah ayaa arki kara boggan — rules-ka Firestore ayaa xaqiijiya.</li>
        </ul>
      </div>

      {restoreFile && (
        <Confirm
          text={`Ma hubtaa inaad ka soo celiso "${restoreFile.name}"? ${Object.values(restoreFile.data).reduce((n, r) => n + (r?.length || 0), 0)} diiwaan ayaa la soo qori doonaa — xogta jirta ee isla ID-ga leh waa la beddeli doonaa.`}
          onCancel={() => setRestoreFile(null)}
          onConfirm={doRestore}
        />
      )}
    </>
  );
}
