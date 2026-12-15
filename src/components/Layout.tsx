import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { branchName } from '../lib/types';
import { Icon } from './ui';

interface NavItem { path: string; title: string; icon: string }

const BRANCH_NAV: { label: string; items: NavItem[] }[] = [
  { label: '', items: [{ path: '/', title: 'Guudmar / Overview', icon: 'dashboard' }] },
  {
    label: 'HAWSHA / OPERATIONS',
    items: [
      { path: '/trips', title: 'Safarrada / Trips', icon: 'route' },
      { path: '/buses', title: 'Basaska / Buses', icon: 'bus' },
      { path: '/extras', title: 'Rakaab Dheeri / Extra Passengers', icon: 'users' },
    ],
  },
  {
    label: 'LACAGAHA / FINANCE',
    items: [
      { path: '/finances', title: 'Deymaha / Amounts Due', icon: 'money' },
      { path: '/payments', title: 'Lacagaha La Bixiyay / Payments', icon: 'receipt' },
    ],
  },
  {
    label: 'WARBIXINADA / REPORTS',
    items: [{ path: '/reports', title: 'Warbixinada / Reports', icon: 'report' }],
  },
];

const ADMIN_NAV: { label: string; items: NavItem[] }[] = [
  { label: '', items: [{ path: '/', title: 'Guudmar / Overview', icon: 'dashboard' }] },
  {
    label: 'DHAMMAAN LAAMAHA / ALL BRANCHES',
    items: [
      { path: '/trips', title: 'Safarrada / Trips', icon: 'route' },
      { path: '/buses', title: 'Basaska / Buses', icon: 'bus' },
      { path: '/extras', title: 'Rakaab Dheeri / Extra Passengers', icon: 'users' },
      { path: '/finances', title: 'Deymaha / Amounts Due', icon: 'money' },
      { path: '/payments', title: 'Lacagaha / Payments', icon: 'receipt' },
    ],
  },
  {
    label: 'MAAMULKA / ADMIN',
    items: [
      { path: '/routes', title: 'Waddooyinka & Qiimaha / Routes & Prices', icon: 'route' },
      { path: '/devices', title: 'Aaladaha / Devices', icon: 'device' },
      { path: '/activity', title: 'Diiwaanka Hawsha / Activity Log', icon: 'eye' },
      { path: '/backup', title: 'Kayd-saar / Backup', icon: 'backup' },
    ],
  },
  {
    label: 'WARBIXINADA / REPORTS',
    items: [{ path: '/reports', title: 'Warbixinada / Reports', icon: 'report' }],
  },
];

export default function Layout() {
  const { session, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const isAdmin = session?.role === 'superadmin';
  const groups = isAdmin ? ADMIN_NAV : BRANCH_NAV;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand" onClick={() => nav('/')}>
          <div className="brand-logo">SB</div>
          <div>
            <div className="brand-name">SUPER BUS</div>
            <div className="brand-sub">{isAdmin ? 'Super Admin' : branchName(session?.branchId || '')}</div>
          </div>
        </div>
        <nav className="side-nav">
          {groups.map((g, i) => (
            <div key={i} className="nav-group">
              {g.label && <div className="nav-label">{g.label}</div>}
              {g.items.map((it) => (
                <NavLink
                  key={it.path} to={it.path} end={it.path === '/'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => setOpen(false)}
                >
                  <Icon name={it.icon} size={17} />
                  <span>{it.title}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <div className="who">{session?.deviceName}</div>
          <div className="sub">{isAdmin ? 'Super Admin Device' : `Laamaha ${branchName(session?.branchId || '')}`}</div>
          <button className="logout-btn" onClick={logout}>
            <Icon name="logout" size={15} /> Ka Bax / Sign Out
          </button>
        </div>
      </aside>
      <div className="main">
        <div className="topbar">
          <button className="icon-btn hamburger" onClick={() => setOpen(!open)} aria-label="Menu">
            <Icon name="menu" size={20} />
          </button>
          <h1>SUPER Bus Company</h1>
          <div className="spacer" />
          <span className="hint">{isAdmin ? 'Super Admin' : branchName(session?.branchId || '')}</span>
        </div>
        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
