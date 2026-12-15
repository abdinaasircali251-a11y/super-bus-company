import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useScope, BranchPicker } from '../context/ScopeContext';
import { useCompanyData, useAllCompanyData } from '../lib/useCompanyData';
import { computeStats, emptyStats, type Stats } from '../lib/calc';
import { fmtMoney, fmtNum, todayISO, monthKey } from '../lib/format';
import { branchName, BRANCHES } from '../lib/types';
import { StatCard, PageHeader, Spinner } from '../components/ui';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';

function StatGrid({ s, title }: { s: Stats; title?: string }) {
  return (
    <>
      {title && <div className="section-title">{title}</div>}
      <div className="grid cols-4">
        <StatCard label="Safarrada" value={fmtNum(s.trips)} icon="route" />
        <StatCard label="Basaska Baxay" value={fmtNum(s.busesDeparted)} icon="bus" />
        <StatCard label="Biriimo" value={fmtNum(s.biriimo)} icon="time" tone="gold" />
        <StatCard label="Sugunto" value={fmtNum(s.suginto)} icon="time" tone="blue" />
        <StatCard label="Rakaabka" value={fmtNum(s.passengers)} icon="users" />
        <StatCard label="Rakaab Dheeri" value={fmtNum(s.additionalPassengers)} icon="user" />
        <StatCard label="Wadarta Rakaabka" value={fmtNum(s.totalPassengers)} icon="users" tone="blue" />
        <StatCard label="Dakhliga Rakaabka" value={fmtMoney(s.mainRevenue)} icon="money" tone="green" />
        <StatCard label="Dakhli Dheeri" value={fmtMoney(s.additionalRevenue)} icon="money" tone="green" />
        <StatCard label="Wadarta Dakhliga" value={fmtMoney(s.totalRevenue)} icon="money" tone="gold" />
        <StatCard label="Lacagta La Filayo" value={fmtMoney(s.amountDue)} icon="receipt" />
        <StatCard label="Lacagta La Bixiyay" value={fmtMoney(s.amountPaid)} icon="receipt" tone="green" />
        <StatCard label="Haraaga" value={fmtMoney(s.remaining)} icon="alert" tone={s.remaining > 0 ? 'red' : 'green'} />
      </div>
    </>
  );
}

export default function Dashboard() {
  const { session } = useAuth();
  const { isAdmin, branch } = useScope();
  const scoped = useCompanyData();
  const all = useAllCompanyData(isAdmin);

  const data = isAdmin ? all : scoped;
  const today = todayISO();
  const thisMonth = monthKey();

  const stats = useMemo(() => {
    if (isAdmin && branch === 'all') {
      return computeStats(data.trips, data.extras, data.finances, data.payments, { branchId: 'all' });
    }
    return computeStats(data.trips, data.extras, data.finances, data.payments);
  }, [data, isAdmin, branch]);

  const perBranch = useMemo(() => {
    const m = new Map<string, Stats>();
    for (const b of BRANCHES) {
      m.set(b.id, computeStats(data.trips, data.extras, data.finances, data.payments, { branchId: b.id }));
    }
    return m;
  }, [data]);

  const monthlyChart = useMemo(() => {
    const map = new Map<string, { month: string; dakhli: number; safarro: number }>();
    for (const t of data.trips) {
      const k = monthKey(t.date);
      const e = map.get(k) || { month: k, dakhli: 0, safarro: 0 };
      e.dakhli += t.passengerRevenue + (t.additionalRevenue || 0);
      e.safarro++;
      map.set(k, e);
    }
    return [...map.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-8);
  }, [data.trips]);

  if (data.loading) return <Spinner />;

  return (
    <>
      <PageHeader title={isAdmin ? 'Super Admin — Guudmarka Shirkadda' : `Laamaha ${branchName(session?.branchId || '')}`} />
      <BranchPicker />

      {isAdmin && branch === 'all' && (
        <>
          <div className="section-title">Shirkadda Guud ahaan — Maanta & Wadarta</div>
          <div className="grid cols-4" style={{ marginBottom: 6 }}>
            <StatCard label="Safarrada Maanta" value={fmtNum(data.trips.filter((t) => t.date === today).length)} icon="calendar" tone="blue" />
            <StatCard label="Safarrada Bishan" value={fmtNum(data.trips.filter((t) => monthKey(t.date) === thisMonth).length)} icon="calendar" />
          </div>
          <StatGrid s={stats} title="Wadarta Shirkadda (Guud)" />
          {BRANCHES.map((b) => (
            <StatGrid key={b.id} s={perBranch.get(b.id) || emptyStats()} title={`Laamaha ${b.name}`} />
          ))}
        </>
      )}

      {(!isAdmin || branch !== 'all') && <StatGrid s={stats} />}

      <div className="section-title">Dakhliga & Safarrada — Bil-bil</div>
      <div className="card">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthlyChart}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f2" />
            <XAxis dataKey="month" fontSize={11} />
            <YAxis yAxisId="left" fontSize={11} />
            <YAxis yAxisId="right" orientation="right" fontSize={11} />
            <Tooltip formatter={(v: any, name: any) => (name === 'dakhli' ? fmtMoney(v) : v)} />
            <Legend />
            <Bar yAxisId="left" dataKey="dakhli" name="Dakhli ($)" fill="#0f2044" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="right" dataKey="safarro" name="Safarro" fill="#c9a227" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
