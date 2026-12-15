import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithCustomToken, signOut, GoogleAuthProvider, type User,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '../firebase';
import type { Session, BranchId } from '../lib/types';
import { loadDeviceCredentials, saveDeviceCredentials, defaultDeviceName } from '../lib/device';

interface AuthCtx {
  fbUser: User | null;
  session: Session | null;
  /** Google account is signed in but this device has no authorised session yet. */
  needsDeviceAuth: boolean;
  googleEmail: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  /** Stored credentials on this device → Cloud Function → custom-token session. */
  resumeDeviceSession: () => Promise<void>;
  /** New device claims a pairing code created by Super Admin. */
  pairDevice: (code: string, deviceName?: string) => Promise<void>;
  /** First-time setup — only works while zero devices exist (or for the owner email). */
  bootstrapSuperAdmin: (deviceName?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({} as AuthCtx);
export const useAuth = () => useContext(Ctx);

async function sessionFromUser(u: User): Promise<Session | null> {
  const tok = await u.getIdTokenResult();
  const c = tok.claims;
  if (!c.deviceId || !c.role) return null;
  return {
    deviceId: String(c.deviceId),
    deviceName: String(c.deviceName || 'Device'),
    role: c.role === 'superadmin' ? 'superadmin' : 'branch',
    branchId: (c.branchId as BranchId) || null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [needsDeviceAuth, setNeedsDeviceAuth] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) { setLoading(false); return; }
    getRedirectResult(auth).catch(() => undefined);
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      if (!u) {
        setSession(null);
        setNeedsDeviceAuth(false);
        setGoogleEmail(null);
        setLoading(false);
        return;
      }
      const s = await sessionFromUser(u);
      if (s) {
        setSession(s);
        setNeedsDeviceAuth(false);
      } else {
        // A plain Google session (the shared company account) — device not yet authorised.
        setSession(null);
        setGoogleEmail(u.email);
        setNeedsDeviceAuth(true);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  async function signInWithGoogle() {
    if (!auth) throw new Error('Firebase ma diyaarsana — hubi .env');
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/popup-closed-by-user') {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw e;
    }
    // onAuthStateChanged picks the Google user up → needsDeviceAuth → try stored creds.
    const creds = loadDeviceCredentials();
    if (creds) await resumeDeviceSession();
  }

  async function resumeDeviceSession() {
    if (!auth || !functions) throw new Error('Firebase ma diyaarsana');
    const creds = loadDeviceCredentials();
    if (!creds) return;
    const fn = httpsCallable(functions, 'deviceLogin');
    const res: any = await fn({ deviceId: creds.deviceId, secret: creds.secret });
    await signInWithCustomToken(auth, res.data.token);
  }

  async function pairDevice(code: string, deviceName?: string) {
    if (!auth || !functions) throw new Error('Firebase ma diyaarsana');
    const fn = httpsCallable(functions, 'claimDevice');
    const res: any = await fn({ code: code.trim().toUpperCase(), deviceName: deviceName || defaultDeviceName() });
    const { deviceId, secret, token } = res.data;
    saveDeviceCredentials({ deviceId, secret });
    await signInWithCustomToken(auth, token);
  }

  async function bootstrapSuperAdmin(deviceName?: string) {
    if (!auth || !functions) throw new Error('Firebase ma diyaarsana');
    const fn = httpsCallable(functions, 'bootstrapSuper');
    const res: any = await fn({ deviceName: deviceName || defaultDeviceName() });
    const { deviceId, secret, token } = res.data;
    saveDeviceCredentials({ deviceId, secret });
    await signInWithCustomToken(auth, token);
  }

  async function logout() {
    if (auth) await signOut(auth);
    setSession(null);
    setNeedsDeviceAuth(false);
    setGoogleEmail(null);
  }

  return (
    <Ctx.Provider value={{
      fbUser, session, needsDeviceAuth, googleEmail, loading,
      signInWithGoogle, resumeDeviceSession, pairDevice, bootstrapSuperAdmin, logout,
    }}>
      {children}
    </Ctx.Provider>
  );
}
