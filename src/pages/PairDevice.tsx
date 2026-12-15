import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { defaultDeviceName } from '../lib/device';
import { Icon, Spinner } from '../components/ui';

function friendly(e: any): string {
  const code = e?.code || '';
  const msg = e?.message || '';
  if (code.includes('permission-denied')) return 'Code-ku ma shaqeeyo, waa la isticmaalay, ama wuu dhacay — code cusub ka codsado Super Admin';
  if (code.includes('already-exists') || code.includes('email-already-in-use')) return 'Aaladdan horey ayaa loo diiwaangeliyay';
  if (code.includes('network') || code.includes('unavailable')) return 'Internet-ka hubi';
  if (code.includes('invalid-email') || code.includes('operation-not-allowed')) return 'Email/Password sign-in lama shideyn — Authentication console-ka';
  return msg || 'Khalad ayaa dhacay';
}

export default function PairDevice() {
  const { googleEmail, pairDevice, bootstrapSuperAdmin, logout } = useAuth();
  const [tab, setTab] = useState<'code' | 'setup'>('code');
  const [code, setCode] = useState('');
  const [name, setName] = useState(defaultDeviceName());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function claim() {
    if (!code.trim()) { setErr('Geli code-ka aad ka heshay Super Admin'); return; }
    setBusy(true); setErr('');
    try {
      await pairDevice(code, name);
    } catch (e: any) {
      setErr(friendly(e));
      setBusy(false);
    }
  }

  async function bootstrap() {
    setBusy(true); setErr('');
    try {
      await bootstrapSuperAdmin(name);
    } catch (e: any) {
      setErr(friendly(e));
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand-logo big"><Icon name="device" size={30} /></div>
        <h1>Oggolaanshaha Aaladda</h1>
        <p className="sub">
          Galaystay: <strong>{googleEmail || 'company account'}</strong><br />
          Aaladdan uma hayso oggolaansho weli.
        </p>

        {busy ? <Spinner /> : (
          <>
            <div className="tabs">
              <button className={tab === 'code' ? 'active' : ''} onClick={() => setTab('code')}>Code Oggolaansho</button>
              <button className={tab === 'setup' ? 'active' : ''} onClick={() => setTab('setup')}>Setup Ugu Horreeya</button>
            </div>

            {tab === 'code' ? (
              <div style={{ textAlign: 'left' }}>
                <div className="field">
                  <label>Code-ka (ka keen Super Admin)</label>
                  <input
                    className="code-input" value={code} maxLength={8}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="XXXXXX" autoFocus
                  />
                </div>
                <div className="field">
                  <label>Magaca aaladdan</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={claim}>
                  <Icon name="check" size={16} /> Oggolow Aaladda
                </button>
              </div>
            ) : (
              <div style={{ textAlign: 'left' }}>
                <p className="hint" style={{ marginBottom: 12 }}>
                  Kaliya marka ugu horreysa ee nidaamka la furayo — aaladdan waxay noqotaa
                  <strong> Super Admin Device</strong>. Haddii aalado kale horey loo oggolaaday,
                  tallaabadan shaqaynmayso — isticmaal code-ka.
                </p>
                <div className="field">
                  <label>Magaca aaladdan</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <button className="btn gold" style={{ width: '100%', justifyContent: 'center' }} onClick={bootstrap}>
                  <Icon name="shield" size={16} /> Dhig Super Admin Device
                </button>
              </div>
            )}

            {err && <p className="error-text" style={{ marginTop: 12 }}>{err}</p>}
            <hr className="divider" />
            <button className="btn ghost sm" onClick={logout}>
              <Icon name="logout" size={14} /> Account kale isticmaal
            </button>
          </>
        )}
      </div>
    </div>
  );
}
