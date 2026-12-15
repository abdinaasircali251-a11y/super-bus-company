import type React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ScopeProvider } from './context/ScopeContext';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import PairDevice from './pages/PairDevice';
import Dashboard from './pages/Dashboard';
import Trips from './pages/Trips';
import Buses from './pages/Buses';
import Extras from './pages/Extras';
import Finances from './pages/Finances';
import Payments from './pages/Payments';
import Reports from './pages/Reports';
import RoutesPrices from './pages/RoutesPrices';
import Devices from './pages/Devices';
import Activity from './pages/Activity';
import Backup from './pages/Backup';

function AdminOnly({ children }: { children: React.ReactElement }) {
  const { session } = useAuth();
  if (session?.role !== 'superadmin') return <Navigate to="/" replace />;
  return children;
}

function Shell() {
  const { fbUser, session, needsDeviceAuth, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!fbUser) return <Login />;
  if (needsDeviceAuth || !session) return <PairDevice />;
  return (
    <ScopeProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="trips" element={<Trips />} />
          <Route path="buses" element={<Buses />} />
          <Route path="extras" element={<Extras />} />
          <Route path="finances" element={<Finances />} />
          <Route path="payments" element={<Payments />} />
          <Route path="reports" element={<Reports />} />
          <Route path="routes" element={<AdminOnly><RoutesPrices /></AdminOnly>} />
          <Route path="devices" element={<AdminOnly><Devices /></AdminOnly>} />
          <Route path="activity" element={<AdminOnly><Activity /></AdminOnly>} />
          <Route path="backup" element={<AdminOnly><Backup /></AdminOnly>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ScopeProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Shell />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
