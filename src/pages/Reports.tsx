import { useMemo, useState } from 'react';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData } from '../lib/useCompanyData';
import { computeStats } from '../lib/calc';
import { fmtDate, fmtMoney, todayISO, monthKey } from '../lib/format';
import { branchName, BRANCHES } from '../lib/types';
import { PageHeader, Icon, Spinner } from '../components/ui';
import { exportPDF, exportExcel } from '../lib/export';
import { useToast } from '../context/ToastContext';

type Mode = 'daily' | 'monthly' | 'yearly' | 'range';

export default function Reports() {
  const { branch, isAdmin } = useScope();
  const data = useCompanyData();
  const toast = useToast();

  const [mode, setMode] = useState<Mode>('monthly');
  const [day, setDay] = useState(todayISO());
  const [month, setMonth] = useState(monthKey());
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [rFrom, setRFrom] = useState(todayISO());
  const [rTo, setRTo] = useState(todayISO());
  const [category, setCategory] = useState('');
  const [route, setRoute] = useState('');

  const { from, to, label } = useMemo(() => {
    switch (mode) {
      case 'daily': return { from: day, to: day, label: `Maalinta ${day}` };
      case 'monthly': return { from: `${month}-01`, to: `${month}-31`, label: `Bisha ${month}` };
      case 'yearly': return { from: `${year}-01-01`, to: `${year}-12-31`, label: `Sanadka ${year}` };
      case 'range': return { from: rFrom, to: rTo, label: `${rFrom} → ${rTo}` };
    }
  }, [mode, day, month, year, rFrom, rTo]);

  const routeOptions = useMemo(() => {
    const set = new Set<string>();
    data.trips.forEach((t) => set.add([t.from, t.to].sort().join('↔')));
    return [...set].sort();
  }, [data.trips]);

  const filter = { branchId: branch, from, to, category: category || undefined, route: route || undefined };
  const s = useMemo(
    () => computeStats(data.trips, data.extras, data.finances, data.payments, filter),
    [data, branch, from, to, category, route],
  );

  const perBranch = useMemo(() => {
    if (!isAdmin || branch !== 'all') return null;
    return BRANCHES.map((b) => ({
      name: b.name,
      s: computeStats(data.trips, data.extras, data.finances, data.payments, { ...filter, branchId: b.id }),
    }));
  }, [data, isAdmin, branch, from, to, category, route]);

  const detailRows = useMemo(() =>
    data.trips
      .filter((t) => (!from || t.date >= from) && (!to || t.date <= to))
      .filter((t) => !category || t.category === category)
      .filter((t) => !route || [t.from, t.to].sort().join('↔') === route)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => {
        const extras = data.extras.filter((e) => e.tripId === t.id);
        return {
          date: fmtDate(t.date), branch: branchName(t.branchId), bus: t.busRegNo,
          cat: t.category === 'biriimo' ? 'Biriimo' : 'Sugunto',
          route: `${t.from}→${t.to}`, time: t.departTime,
          pax: t.passengers, extraPax: extras.reduce((a, e) => a + e.count, 0),
          rev: t.passengerRevenue, extraRev: extras.reduce((a, e) => a + e.total, 0),
          total: t.passengerRevenue + extras.reduce((a, e) => a + e.total, 0),
        };
      }),
    [data.trips, data.extras, from, to, category, route]);

  const detailCols = [
    { key: 'date', label: 'Taariikh' }, { key: 'branch', label: 'Laanta' },
    { key: 'bus', label: 'Bas' }, { key: 'cat', label: 'Nooca' },
    { key: 'route', label: 'Waddo' }, { key: 'time', label: 'Waqti' },
    { key: 'pax', label: 'Rakaab' }, { key: 'extraPax', label: 'Dheeri' },
    { key: 'rev', label: 'Dakhli' }, { key: 'extraRev', label: 'Dakhli Dheeri' }, { key: 'total', label: 'Wadarta' },
  ];

  const scopeName = branch === 'all' ? 'Shirkadda-Dhammaan' : branchName(branch);
  const fileBase = `superbus-${scopeName}-${mode}-${from}_${to}`.replace(/[:\s]/g, '');

  function doPDF() {
    exportPDF(`Warbixin — ${scopeName} — ${label}`, detailCols, detailRows, fileBase,
      `Safarro: ${s.trips} · Rakaab: ${s.totalPassengers} · Dakhli: ${fmtMoney(s.totalRevenue)} · Haraaga: ${fmtMoney(s.remaining)}`);
    toast('PDF waa la soo dejiyay');
  }
  function doExcel() {
    exportExcel('Warbixin', detailCols, detailRows, fileBase);
    toast('Excel waa la soo dejiyay');
  }

  return (
    <>
      <PageHeader title="Warbixinada / Reports">
        <button className="btn red" onClick={doPDF}><Icon name="download" size={15} /> PDF</button>
        <button className="btn green" onClick={doExcel}><Icon name="download" size={15} /> Excel</button>
      </PageHeader>
      <BranchPicker />

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="chip-row">
          {(['daily', 'monthly', 'yearly', 'range'] as Mode[]).map((m) => (
            <button key={m} className={`chip ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
              {m === 'daily' ? 'Maalinle' : m === 'monthly' ? 'Bille' : m === 'yearly' ? 'Sanadle' : 'Xad'}
            </button>
          ))}
        </div>
        <div className="filters">
          {mode === 'daily' && <div className="field"><label>Maalinta</label><input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></div>}
          {mode === 'monthly' && <div className="field"><label>Bisha</label><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></div>}
          {mode === 'yearly' && <div className="field"><label>Sanadka</label><input type="number" min="2020" max="2100" value={year} onChange={(e) => setYear(e.target.value)} /></div>}
          {mode === 'range' && (
            <>
              <div className="field"><label>Laga bilaabo</label><input type="date" value={rFrom} onChange={(e) => setRFrom(e.target.value)} /></div>
              <div className="field"><label>Ilaa</label><input type="date" value={rTo} onChange={(e) => setRTo(e.target.value)} /></div>
            </>
          )}
          <div className="field">
            <label>Nooca Baska</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Dhammaan</option><option value="biriimo">Biriimo</option><option value="sugunto">Sugunto</option>
            </select>
          </div>
          <div className="field">
            <label>Waddada</label>
            <select value={route} onChange={(e) => setRoute(e.target.value)}>
              <option value="">Dhammaan</option>
              {routeOptions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
      </div>

      {data.loading ? <Spinner /> : (
        <>
          <div className="grid cols-4" style={{ marginBottom: 14 }}>
            <div className="stat-card"><div><div className="stat-label">Safarro / Basas Baxay</div><div className="stat-value">{s.trips} / {s.busesDeparted}</div><div className="stat-sub">Biriimo {s.biriimo} · Sugunto {s.suginto}</div></div></div>
            <div className="stat-card tone-blue"><div><div className="stat-label">Rakaabka</div><div className="stat-value">{s.totalPassengers}</div><div className="stat-sub">Asli {s.passengers} + Dheeri {s.additionalPassengers}</div></div></div>
            <div className="stat-card tone-gold"><div><div className="stat-label">Wadarta Dakhliga</div><div className="stat-value">{fmtMoney(s.totalRevenue)}</div><div className="stat-sub">Asli {fmtMoney(s.mainRevenue)} + Dheeri {fmtMoney(s.additionalRevenue)}</div></div></div>
            <div className="stat-card tone-red"><div><div className="stat-label">Haraaga</div><div className="stat-value">{fmtMoney(s.remaining)}</div><div className="stat-sub">La filayo {fmtMoney(s.amountDue)} · La bixiyay {fmtMoney(s.amountPaid)}</div></div></div>
          </div>

          {perBranch && (
            <div className="card" style={{ marginBottom: 14 }}>
              <h3>Laamaha — isbarbar dhig</h3>
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>Laanta</th><th className="num">Safarro</th><th className="num">Rakaab</th><th className="num">Dakhli</th><th className="num">La Filayo</th><th className="num">La Bixiyay</th><th className="num">Haraaga</th></tr></thead>
                  <tbody>
                    {perBranch.map((b) => (
                      <tr key={b.name}>
                        <td><strong>{b.name}</strong></td>
                        <td className="num">{b.s.trips}</td>
                        <td className="num">{b.s.totalPassengers}</td>
                        <td className="num">{fmtMoney(b.s.totalRevenue)}</td>
                        <td className="num">{fmtMoney(b.s.amountDue)}</td>
                        <td className="num">{fmtMoney(b.s.amountPaid)}</td>
                        <td className="num">{fmtMoney(b.s.remaining)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card">
            <h3>Safarrada — {label} ({detailRows.length})</h3>
            {detailRows.length === 0 ? <div className="empty-state">Xog ma jirto muddadan.</div> : (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr>{detailCols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
                  <tbody>
                    {detailRows.slice(0, 300).map((r, i) => (
                      <tr key={i}>{detailCols.map((c) => <td key={c.key} className={typeof r[c.key as keyof typeof r] === 'number' ? 'num' : ''}>{String(r[c.key as keyof typeof r])}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
