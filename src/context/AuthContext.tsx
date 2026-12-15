import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signOut, deleteUser, GoogleAuthProvider, type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Session, BranchId } from '../lib/types';
import { loadDeviceCredentials, saveDeviceCredentials, clearDeviceCredentials, defaultDeviceName } from '../lib/device';

/**
 * Auth model (works on the free Spark plan — no Cloud Functions needed):
 *
 *   1. Google sign-in = the company front door (one shared Gmail).
 *   2. Each authorised device then gets its own hidden Firebase Auth user:
 *      `dev_<id>@device.super` with a generated secret stored on the device.
 *      That account's uid keys `devices/{uid}` → { role, branchId }.
 *   3. Firestore rules resolve request.auth.uid → devices doc → enforce
 *      branch isolation and Super Admin scope server-side.
 */

const DEVICE_DOMAIN = '@device.super';

// Only the company owner account may pass the login gate.
// (Device accounts dev_*@device.super bypass this — they are the real sessions.)
const ALLOWED_GATE_EMAILS = new Set([
  'abdinasircali251@gmail.com',
  'abdinaasircali251@gmail.com',
]);

interface AuthCtx {
  fbUser: User | null;
  session: Session | null;
  needsDeviceAuth: boolean;
  googleEmail: string | null;
  gateError: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  pairDevice: (code: string, deviceName?: string) => Promise<void>;
  bootstrapSuperAdmin: (deviceName?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({} as AuthCtx);
export const useAuth = () => useContext(Ctx);

const isDeviceUser = (u: User) => !!u.email?.endsWith(DEVICE_DOMAIN);

async function sessionFromDevice(uid: string): Promise<Session | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'devices', uid));
  if (!snap.exists()) return null;
  const d = snap.data();
  if (d.revoked) return null;
  return {
    deviceId: uid,
    deviceName: String(d.name || 'Device'),
    role: d.role === 'superadmin' ? 'superadmin' : 'branch',
    branchId: (d.branchId as BranchId) || null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [needsDeviceAuth, setNeedsDeviceAuth] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    if (!auth) { setLoading(false); return; }
    getRedirectResult(auth).catch(() => undefined);
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      if (!u) {
        setSession(null);
        setLoading(false);
        return;
      }
      if (isDeviceUser(u)) {
        // authorised-device session → load its role/branch from devices doc
        const s = await sessionFromDevice(u.uid);
        setSession(s);
        setNeedsDeviceAuth(!s);
        setLoading(false);
        return;
      }
      // Gate account (Google or email/password) — only the owner email proceeds.
      if (u.email && !ALLOWED_GATE_EMAILS.has(u.email.toLowerCase())) {
        await signOut(auth);
        setGateError('Account-kan lama oggola — isticmaal email-ka shirkadda');
        setLoading(false);
        return;
      }
      // If this device was authorised before, swap straight into its session.
      setGateError(null);
      setGoogleEmail(u.email);
      const creds = loadDeviceCredentials();
      if (creds && db && auth) {
        setTransitioning(true);
        try {
          await signOut(auth);
          await signInWithEmailAndPassword(auth, creds.email, creds.password);
          // onAuthStateChanged fires again with the device session
        } catch {
          setNeedsDeviceAuth(true); // creds stale/revoked → re-pair
        } finally {
          setTransitioning(false);
        }
      } else {
        setSession(null);
        setNeedsDeviceAuth(true);
        setLoading(false);
      }
    });
    return unsub;
  }, []);

  async function signInWithGoogle() {
    if (!auth) throw new Error('Firebase ma diyaarsana — hubi .env');
    // Redirect flow — reliable on desktop browsers, embedded webviews,
    // Electron, and mobile (popup↔opener messaging is fragile there).
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      if (e?.code !== 'auth/cancelled-popup-request') {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw e;
    }
  }

  async function signInWithEmail(email: string, password: string) {
    if (!auth) throw new Error('Firebase ma diyaarsana — hubi .env');
    setGateError(null);
    await signInWithEmailAndPassword(auth, email, password);
  }

  /** Create (or reuse) the hidden device auth account, then claim the code. */
  async function ensureDeviceUser(): Promise<User> {
    if (!auth) throw new Error('Firebase ma diyaarsana');
    if (auth.currentUser && isDeviceUser(auth.currentUser)) return auth.currentUser;
    const id = Math.random().toString(36).slice(2, 10);
    const password = crypto.randomUUID() + crypto.randomUUID();
    const email = `dev_${id}${DEVICE_DOMAIN}`;
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    saveDeviceCredentials({ email, password });
    return cred.user;
  }

  async function pairDevice(code: string, deviceName?: string) {
    if (!auth || !db) throw new Error('Firebase ma diyaarsana');
    const c = code.trim().toUpperCase();
    if (!c) throw new Error('Geli code-ka');

    // If we still hold the Google session, leave it — the device user takes over.
    if (auth.currentUser && !isDeviceUser(auth.currentUser)) await signOut(auth);
    const u = await ensureDeviceUser();

    try {
      // 1) claim the code (rules: only if unused → sets claimedBy = our uid)
      await updateDoc(doc(db, 'pairingCodes', c), {
        used: true, claimedBy: u.uid,
      });
      // 2) read the code's intended role/branch
      const codeSnap = await getDoc(doc(db, 'pairingCodes', c));
      const cd = codeSnap.data()!;
      // 3) create our devices doc (rules verify claim + role/branch match)
      await setDoc(doc(db, 'devices', u.uid), {
        name: deviceName || defaultDeviceName(),
        role: cd.role,
        branchId: cd.branchId || null,
        pairCode: c,
        revoked: false,
        createdBy: googleEmail || '',
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      // code invalid/used → remove the orphaned auth user we just made
      clearDeviceCredentials();
      try { await deleteUser(u); } catch { /* already used uid — keep it */ }
      throw e;
    }
  }

  async function bootstrapSuperAdmin(deviceName?: string) {
    if (!auth || !db) throw new Error('Firebase ma diyaarsana');
    if (auth.currentUser && !isDeviceUser(auth.currentUser)) await signOut(auth);
    const u = await ensureDeviceUser();
    try {
      await setDoc(doc(db, 'devices', u.uid), {
        name: deviceName || defaultDeviceName(),
        role: 'superadmin',
        branchId: null,
        pairCode: '',
        revoked: false,
        createdBy: googleEmail || '',
        createdAt: serverTimestamp(),
      });
      // lock bootstrap — no more free superadmin devices
      await setDoc(doc(db, 'settings', 'bootstrapDone'), {
        at: serverTimestamp(), by: googleEmail || '',
      });
    } catch (e) {
      clearDeviceCredentials();
      try { await deleteUser(u); } catch { /* ignore */ }
      throw e;
    }
  }

  async function logout() {
    if (auth) await signOut(auth);
    setSession(null);
    setNeedsDeviceAuth(false);
    setGoogleEmail(null);
    // keep device credentials: next Google sign-in restores the device session
  }

  return (
    <Ctx.Provider value={{
      fbUser, session, needsDeviceAuth, googleEmail, gateError, loading: loading || transitioning,
      signInWithGoogle, signInWithEmail, pairDevice, bootstrapSuperAdmin, logout,
    }}>
      {children}
    </Ctx.Provider>
  );
}
