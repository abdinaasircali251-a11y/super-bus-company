import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, signOut, GoogleAuthProvider, type User,
} from 'firebase/auth';
import { auth } from '../firebase';
import type { Session } from '../lib/types';

/**
 * Auth model — Spark plan, single admin:
 *   Kaliya email-ka milkiilaha ayaa gal kara. Session-ka = superadmin
 *   si toos ah — device codes lama rabo.
 */

const ALLOWED_EMAILS = new Set([
  'abdinasircali251@gmail.com',
  'abdinaasircali251@gmail.com',
]);
export const isAllowedEmail = (e?: string | null) => !!e && ALLOWED_EMAILS.has(e.toLowerCase());

interface AuthCtx {
  fbUser: User | null;
  session: Session | null;
  googleEmail: string | null;
  gateError: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({} as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
      if (!isAllowedEmail(u.email)) {
        if (auth) await signOut(auth);
        setSession(null);
        setGateError('Account-kan lama oggola — isticmaal email-ka shirkadda');
        setLoading(false);
        return;
      }
      setGateError(null);
      setGoogleEmail(u.email);
      setSession({ deviceId: u.uid, deviceName: 'Admin', role: 'superadmin', branchId: null });
      setLoading(false);
    });
    return unsub;
  }, []);

  async function signInWithGoogle() {
    if (!auth) throw new Error('Firebase ma diyaarsana — hubi .env');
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

  async function logout() {
    if (auth) await signOut(auth);
    setSession(null);
    setGoogleEmail(null);
  }

  return (
    <Ctx.Provider value={{
      fbUser, session, googleEmail, gateError, loading,
      signInWithGoogle, signInWithEmail, logout,
    }}>
      {children}
    </Ctx.Provider>
  );
}
