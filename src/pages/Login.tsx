import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { firebaseConfigured } from '../firebase';
import { Icon } from '../components/ui';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/>
      <path fill="#FBBC05" d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"/>
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.8 11.42 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>
    </svg>
  );
}

export default function Login() {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function go() {
    setBusy(true); setErr('');
    try {
      await signInWithGoogle();
    } catch (e: any) {
      setErr(friendly(e));
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand-logo big"><Icon name="bus" size={30} /></div>
        <h1>SUPER BUS COMPANY</h1>
        <p className="sub">Nidaamka Maamulka — Garoowe · Boosaaso · Gaalkacyo</p>
        {firebaseConfigured ? (
          <>
            <button className="google-btn" onClick={go} disabled={busy}>
              <GoogleMark /> {busy ? 'Fadhiga...' : 'Ku Soo Gal Google Account-ka Shirkadda'}
            </button>
            <p className="hint" style={{ marginTop: 14 }}>
              Hal account oo Google ah ayaa loo isticmaalaa dhammaan laamaha.
            </p>
            {err && <p className="error-text" style={{ marginTop: 10 }}>{err}</p>}
          </>
        ) : (
          <div style={{ textAlign: 'left' }}>
            <p className="error-text">Firebase weli lama dejin.</p>
            <ol style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10, paddingLeft: 18, lineHeight: 1.8 }}>
              <li>Firebase Console → Project Settings → Web app config</li>
              <li>Koobiyee qiimayaasha gudaha faylka <code>.env</code></li>
              <li>Dib u bilow <code>npm run dev</code></li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

function friendly(e: any): string {
  const code = e?.code || '';
  if (code.includes('popup-closed')) return 'Popup-ka waa la xiray — isku day mar kale';
  if (code.includes('network')) return 'Internet-ka hubi';
  if (code.includes('unauthorized-domain')) return 'Domain-kan looma oggola — Authorized Domains ku dar Firebase Console';
  return e?.message || 'Khalad ayaa dhacay';
}
