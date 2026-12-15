import { useEffect, useState } from 'react';
import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc,
  serverTimestamp, query, orderBy, getDoc, setDoc, getDocs,
  where, writeBatch, type QueryConstraint,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { Session } from './types';

export type Row = Record<string, any> & { id: string };

/** Real-time subscription to a Firestore collection, optionally branch-scoped. */
export function useCollection(
  name: string,
  orderField?: string,
  enabled = true,
  branchId?: string | null,
): { rows: Row[]; loading: boolean } {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!db || !enabled) { setRows([]); setLoading(false); return; }
    const constraints: QueryConstraint[] = [];
    if (branchId) constraints.push(where('branchId', '==', branchId));
    if (orderField) constraints.push(orderBy(orderField, 'desc'));
    const q = query(collection(db, name), ...constraints);
    const unsub = onSnapshot(q, (snap) => {
      setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [name, orderField, enabled, branchId]);
  return { rows, loading };
}

async function audit(action: string, col: string, docId: string, detail: string, session?: Session | null, branchId?: string) {
  if (!db) return;
  try {
    await addDoc(collection(db, 'activityLogs'), {
      action, collection: col, docId, detail,
      branchId: branchId || session?.branchId || '',
      deviceId: session?.deviceId || '', deviceName: session?.deviceName || '',
      timestamp: serverTimestamp(),
    });
  } catch { /* audit failures must not break the app */ }
}

export async function fsAdd(col: string, data: Record<string, any>, session?: Session | null) {
  if (!db) throw new Error('Firestore ma diyaarsana');
  const clean = {
    ...data,
    deviceId: session?.deviceId || '',
    deviceName: session?.deviceName || '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, col), clean);
  await audit('create', col, ref.id, summarize(data), session, data.branchId);
  return ref.id;
}

export async function fsUpdate(col: string, id: string, data: Record<string, any>, session?: Session | null) {
  if (!db) throw new Error('Firestore ma diyaarsana');
  await updateDoc(doc(db, col, id), { ...data, updatedAt: serverTimestamp() });
  await audit('update', col, id, summarize(data), session, data.branchId);
}

export async function fsDelete(col: string, id: string, session?: Session | null, branchId?: string) {
  if (!db) throw new Error('Firestore ma diyaarsana');
  await deleteDoc(doc(db, col, id));
  await audit('delete', col, id, '', session, branchId);
}

export async function fsGet(col: string, id: string): Promise<Row | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, col, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function fsSet(col: string, id: string, data: Record<string, any>) {
  if (!db) throw new Error('Firestore ma diyaarsana');
  await setDoc(doc(db, col, id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
}

export async function fsQuery(col: string, ...constraints: QueryConstraint[]): Promise<Row[]> {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, col), ...constraints));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Fetch every doc of a collection (for backups). */
export async function fsGetAll(col: string): Promise<Row[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, col));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Batch-write docs back into a collection (used by restore). */
export async function fsRestore(col: string, rows: Row[]): Promise<number> {
  if (!db) return 0;
  let n = 0;
  for (let i = 0; i < rows.length; i += 400) {
    const batch = writeBatch(db);
    for (const r of rows.slice(i, i + 400)) {
      const { id, ...data } = r;
      batch.set(doc(db, col, id), data);
    }
    await batch.commit();
    n += Math.min(400, rows.length - i);
  }
  return n;
}

function summarize(data: Record<string, any>): string {
  return Object.entries(data)
    .filter(([k]) => !['createdAt', 'updatedAt', 'deviceId', 'deviceName'].includes(k))
    .slice(0, 6)
    .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join('; ');
}
