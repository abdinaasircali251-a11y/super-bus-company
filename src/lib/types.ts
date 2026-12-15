// ---------- SUPER BUS COMPANY — shared types ----------

export type BranchId = 'garoowe' | 'boosaaso' | 'gaalkacyo';
export type DeviceRole = 'superadmin' | 'branch';
export type BusCategory = 'biriimo' | 'sugunto';

export const BRANCHES: { id: BranchId; name: string }[] = [
  { id: 'garoowe', name: 'Garoowe' },
  { id: 'boosaaso', name: 'Boosaaso' },
  { id: 'gaalkacyo', name: 'Gaalkacyo' },
];

export const BRANCH_NAMES: Record<string, string> = {
  garoowe: 'Garoowe',
  boosaaso: 'Boosaaso',
  gaalkacyo: 'Gaalkacyo',
};

export function branchName(id?: string): string {
  return (id && BRANCH_NAMES[id]) || id || '—';
}

/** Pair of cities that form a supported route (order-insensitive). */
export const ROUTE_PAIRS: [string, string][] = [
  ['Garoowe', 'Boosaaso'],
  ['Gaalkacyo', 'Boosaaso'],
  ['Garoowe', 'Gaalkacyo'],
];

export const CITIES = ['Garoowe', 'Boosaaso', 'Gaalkacyo'];

export interface DeviceDoc {
  id: string;
  name: string;
  role: DeviceRole;
  branchId?: BranchId;
  revoked?: boolean;
  createdAt?: any;
  lastSeen?: any;
  createdBy?: string;
}

export interface Session {
  deviceId: string;
  deviceName: string;
  role: DeviceRole;
  branchId: BranchId | null;
}

export interface RoutePrice {
  id: string;
  from: string;
  to: string;
  biriimoPrice: number;
  sugintoPrice: number;
  active: boolean;
}

export interface Bus {
  id: string;
  branchId: BranchId;
  regNo: string;
  name: string;
  category?: BusCategory | '';
  status: 'active' | 'maintenance' | 'inactive';
  notes?: string;
  deviceId?: string;
}

export interface Trip {
  id: string;
  branchId: BranchId;
  date: string; // YYYY-MM-DD
  busId?: string;
  busRegNo: string;
  category: BusCategory;
  from: string;
  to: string;
  departTime: string; // HH:MM
  passengers: number;
  pricePerPassenger: number;
  passengerRevenue: number;
  additionalRevenue: number; // denormalised sum of additionalPassengers
  notes?: string;
  deviceId?: string;
  deviceName?: string;
  createdAt?: any;
}

export interface AdditionalPassenger {
  id: string;
  tripId: string;
  branchId: BranchId;
  date: string;
  pickupLocation: string;
  count: number;
  pricePer: number;
  total: number;
  notes?: string;
  deviceId?: string;
}

export interface Finance {
  id: string;
  branchId: BranchId;
  title: string;
  tripId?: string;
  date: string;
  amountDue: number;
  amountPaid: number;
  remaining: number;
  status: 'open' | 'paid';
  notes?: string;
  deviceId?: string;
}

export interface Payment {
  id: string;
  financeId: string;
  branchId: BranchId;
  date: string;
  amount: number;
  description?: string;
  deviceId?: string;
  deviceName?: string;
  createdAt?: any;
}

export interface ActivityLog {
  id: string;
  action: string;
  collection: string;
  docId: string;
  branchId?: string;
  detail: string;
  deviceId?: string;
  deviceName?: string;
  timestamp?: any;
}
