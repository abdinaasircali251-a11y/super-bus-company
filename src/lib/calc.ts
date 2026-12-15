import type { Trip, AdditionalPassenger, Finance, Payment, BranchId } from './types';
import { inPeriod } from './format';

export interface Stats {
  trips: number;
  busesDeparted: number; // unique buses that departed
  biriimo: number;
  suginto: number;
  passengers: number;        // original passengers
  additionalPassengers: number;
  totalPassengers: number;
  mainRevenue: number;       // original passenger revenue
  additionalRevenue: number;
  totalRevenue: number;
  amountDue: number;
  amountPaid: number;
  remaining: number;
}

export function emptyStats(): Stats {
  return {
    trips: 0, busesDeparted: 0, biriimo: 0, suginto: 0,
    passengers: 0, additionalPassengers: 0, totalPassengers: 0,
    mainRevenue: 0, additionalRevenue: 0, totalRevenue: 0,
    amountDue: 0, amountPaid: 0, remaining: 0,
  };
}

export interface FilterOpts {
  branchId?: BranchId | 'all';
  from?: string;
  to?: string;
  category?: string;
  route?: string; // "Garoowe→Boosaaso" style: sorted pair joined by '↔'
}

function routeKey(from: string, to: string): string {
  return [from, to].sort().join('↔');
}

export function computeStats(
  trips: Trip[],
  extras: AdditionalPassenger[],
  finances: Finance[],
  payments: Payment[],
  f: FilterOpts = {},
): Stats {
  const s = emptyStats();
  const busSet = new Set<string>();

  for (const t of trips) {
    if (f.branchId && f.branchId !== 'all' && t.branchId !== f.branchId) continue;
    if (!inPeriod(t.date, f.from, f.to)) continue;
    if (f.category && t.category !== f.category) continue;
    if (f.route && routeKey(t.from, t.to) !== f.route) continue;
    s.trips++;
    if (t.busRegNo) busSet.add(t.busRegNo);
    if (t.category === 'biriimo') s.biriimo++; else s.suginto++;
    s.passengers += Number(t.passengers) || 0;
    s.mainRevenue += Number(t.passengerRevenue) || 0;
  }
  s.busesDeparted = busSet.size;

  for (const e of extras) {
    if (f.branchId && f.branchId !== 'all' && e.branchId !== f.branchId) continue;
    if (!inPeriod(e.date, f.from, f.to)) continue;
    if (f.route) {
      const trip = trips.find((t) => t.id === e.tripId);
      if (!trip || routeKey(trip.from, trip.to) !== f.route) continue;
    }
    if (f.category) {
      const trip = trips.find((t) => t.id === e.tripId);
      if (trip && trip.category !== f.category) continue;
    }
    s.additionalPassengers += Number(e.count) || 0;
    s.additionalRevenue += Number(e.total) || 0;
  }

  for (const fin of finances) {
    if (f.branchId && f.branchId !== 'all' && fin.branchId !== f.branchId) continue;
    if (!inPeriod(fin.date, f.from, f.to)) continue;
    s.amountDue += Number(fin.amountDue) || 0;
  }

  for (const p of payments) {
    if (f.branchId && f.branchId !== 'all' && p.branchId !== f.branchId) continue;
    if (!inPeriod(p.date, f.from, f.to)) continue;
    s.amountPaid += Number(p.amount) || 0;
  }

  s.totalPassengers = s.passengers + s.additionalPassengers;
  s.totalRevenue = s.mainRevenue + s.additionalRevenue;
  s.remaining = s.amountDue - s.amountPaid;
  return s;
}
