import { createContext, useContext, useState, type ReactNode } from 'react';
import type { BranchId } from '../lib/types';
import { useAuth } from './AuthContext';

interface ScopeCtx {
  /** Effective branch filter. 'all' is only possible for Super Admin. */
  branch: BranchId | 'all';
  setBranch: (b: BranchId | 'all') => void;
  isAdmin: boolean;
  /** BranchId to stamp onto new records — null for admin in 'all' mode (must pick). */
  writeBranch: BranchId | null;
}

const Ctx = createContext<ScopeCtx>({ branch: 'all', setBranch: () => undefined, isAdmin: false, writeBranch: null });
export const useScope = () => useContext(Ctx);

export function ScopeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const isAdmin = session?.role === 'superadmin';
  const [sel, setSel] = useState<BranchId | 'all'>('all');

  const branch: BranchId | 'all' = isAdmin ? sel : (session?.branchId || 'garoowe');
  const writeBranch: BranchId | null = isAdmin
    ? (sel === 'all' ? null : sel)
    : (session?.branchId || null);

  return (
    <Ctx.Provider value={{ branch, setBranch: setSel, isAdmin, writeBranch }}>
      {children}
    </Ctx.Provider>
  );
}

/** Branch selector chips for Super Admin (Garoowe / Boosaaso / Gaalkacyo / Dhammaan). */
export function BranchPicker() {
  const { isAdmin, branch, setBranch } = useScope();
  if (!isAdmin) return null;
  return (
    <div className="chip-row">
      <button className={`chip ${branch === 'all' ? 'active' : ''}`} onClick={() => setBranch('all')}>Dhammaan</button>
      <button className={`chip ${branch === 'garoowe' ? 'active' : ''}`} onClick={() => setBranch('garoowe')}>Garoowe</button>
      <button className={`chip ${branch === 'boosaaso' ? 'active' : ''}`} onClick={() => setBranch('boosaaso')}>Boosaaso</button>
      <button className={`chip ${branch === 'gaalkacyo' ? 'active' : ''}`} onClick={() => setBranch('gaalkacyo')}>Gaalkacyo</button>
    </div>
  );
}
