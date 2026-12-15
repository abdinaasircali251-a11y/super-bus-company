import { useCollection } from './data';
import { useScope } from '../context/ScopeContext';
import type { Trip, Bus, AdditionalPassenger, Finance, Payment, RoutePrice } from './types';

export interface CompanyData {
  trips: Trip[];
  buses: Bus[];
  extras: AdditionalPassenger[];
  finances: Finance[];
  payments: Payment[];
  routes: RoutePrice[];
  loading: boolean;
}

/**
 * Loads the operational collections. Branch devices only receive their own
 * branch's docs (the Firestore rules reject anything wider). Super Admin can
 * pass scope 'all' to receive everything.
 */
export function useCompanyData(): CompanyData {
  const { branch } = useScope();
  const scoped = branch === 'all' ? undefined : branch;

  const trips = useCollection('trips', 'date', true, scoped);
  const buses = useCollection('buses', undefined, true, scoped);
  const extras = useCollection('additionalPassengers', 'date', true, scoped);
  const finances = useCollection('finances', 'date', true, scoped);
  const payments = useCollection('payments', 'date', true, scoped);
  const routes = useCollection('routes');

  return {
    trips: trips.rows as unknown as Trip[],
    buses: buses.rows as unknown as Bus[],
    extras: extras.rows as unknown as AdditionalPassenger[],
    finances: finances.rows as unknown as Finance[],
    payments: payments.rows as unknown as Payment[],
    routes: routes.rows as unknown as RoutePrice[],
    loading: trips.loading || buses.loading || finances.loading,
  };
}

/** Unscoped (all-branch) loader — only meaningful for Super Admin. */
export function useAllCompanyData(enabled = true): CompanyData {
  const trips = useCollection('trips', 'date', enabled);
  const buses = useCollection('buses', undefined, enabled);
  const extras = useCollection('additionalPassengers', 'date', enabled);
  const finances = useCollection('finances', 'date', enabled);
  const payments = useCollection('payments', 'date', enabled);
  const routes = useCollection('routes', undefined, enabled);

  return {
    trips: trips.rows as unknown as Trip[],
    buses: buses.rows as unknown as Bus[],
    extras: extras.rows as unknown as AdditionalPassenger[],
    finances: finances.rows as unknown as Finance[],
    payments: payments.rows as unknown as Payment[],
    routes: routes.rows as unknown as RoutePrice[],
    loading: trips.loading || buses.loading || finances.loading,
  };
}
