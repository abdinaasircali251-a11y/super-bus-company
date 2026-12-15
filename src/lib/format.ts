export function fmtMoney(amount: number): string {
  const v = Number(amount || 0);
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString('en-US');
}

export function fmtDate(d?: string | Date | null): string {
  if (!d) return '—';
  const dt = typeof d === 'string' ? new Date(d) : d;
  if (isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('en-GB');
}

export function fmtDateTime(ts: any): string {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('en-GB')} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function monthKey(d?: string | Date): string {
  if (typeof d === 'string') return d.slice(0, 7);
  const dt = d || new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function inPeriod(dateStr: string | undefined, from?: string, to?: string): boolean {
  if (!dateStr) return false;
  if (from && dateStr < from) return false;
  if (to && dateStr > to) return false;
  return true;
}

/** Biriimo: departure 05:00–06:00. Sugunto: 07:00 or later.
 *  Returns null with a warning flag when the time is in the undefined gap (06:01–06:59). */
export function classifyDeparture(departTime: string): { category: 'biriimo' | 'sugunto' | null; warning?: string } {
  if (!departTime) return { category: null, warning: 'Waqti ma jiro' };
  const [h, m] = departTime.split(':').map(Number);
  const mins = (h || 0) * 60 + (m || 0);
  if (mins >= 300 && mins <= 360) return { category: 'biriimo' }; // 05:00–06:00
  if (mins >= 420) return { category: 'sugunto' };               // 07:00+
  return { category: null, warning: 'Waqti bixitaan oo aan ahayn Biriimo (5–6 AM) ama Sugunto (7+ AM)' };
}
