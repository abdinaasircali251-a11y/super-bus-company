import type { ReactNode } from 'react';

const ICONS: Record<string, string> = {
  bus: 'M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1h-1v1.5a1.5 1.5 0 01-3 0V17H8v1.5a1.5 1.5 0 01-3 0V17H4a1 1 0 01-1-1V6a1 1 0 011-1zm1 2v5h14V7H5zm0 7v1h2.5a1.5 1.5 0 013 0H14a1.5 1.5 0 013 0H19v-1H5z',
  route: 'M4 2a2 2 0 100 4 2 2 0 000-4zm14 14a2 2 0 100 4 2 2 0 000-4zM4 6v3a3 3 0 003 3h7a3 3 0 013 3v1h-2v-1a1 1 0 00-1-1H7a5 5 0 01-5-5V6h2z',
  users: 'M8 4a3 3 0 110 6 3 3 0 010-6zm8 0a3 3 0 110 6 3 3 0 010-6zM2 20v-2c0-2.8 2.7-4.5 6-4.5s6 1.7 6 4.5v2H2zm14 0v-2c0-1.2-.3-2.2-1-3 2.8.2 5 1.6 5 3.5V20h-4z',
  user: 'M12 2a4 4 0 110 8 4 4 0 010-8zm0 10c4.4 0 8 2.2 8 5v3H4v-3c0-2.8 3.6-5 8-5z',
  money: 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 4c-2.5 0-4 1.3-4 3h2c0-.7.8-1.2 2-1.2s2 .5 2 1.2c0 .5-.3.8-1.6 1.2l-1.6.4C9 11.2 8 12 8 13.6c0 1.8 1.5 3 3 3.4V18h2v-1c2.3-.2 3.9-1.4 3.9-3.4h-2c0 .9-.9 1.4-2 1.4-1 0-1.9-.4-1.9-1.2 0-.5.3-.8 1.6-1.1l1.7-.5C14.9 12 16 11.2 16 9.8c0-1.9-1.6-3.1-3-3.3V5h-2v1z',
  gear: 'M12 8a4 4 0 110 8 4 4 0 010-8zm9.4 4a7.4 7.4 0 01-.1 1l2 1.6-2 3.4-2.4-.9a7.6 7.6 0 01-1.7 1l-.4 2.5h-4l-.3-2.5a7.6 7.6 0 01-1.7-1l-2.4 1-2-3.5 2-1.5a7.4 7.4 0 010-2l-2-1.6 2-3.4 2.4.9a7.6 7.6 0 011.7-1L12.6 2h4l.4 2.5a7.6 7.6 0 01-1.7 1l2.4-1 2 3.5-2 1.5a7.4 7.4 0 010-.7 7.4 7.4 0 010 .7z',
  receipt: 'M5 2h14v20l-2.5-2-2.5 2-2-1.8L10 22l-2.5-2L5 22V2zm3 5h8V5H8v2zm0 4h8V9H8v2zm0 4h5v-2H8v2z',
  'chart-up': 'M3 3h2v16h16v2H3V3zm5 12V9H6v6h2zm4 0V5h-2v10h2zm4 0V8h-2v7h2zm4 0V3h-2v12h2z',
  calendar: 'M5 3h2V1h2v2h6V1h2v2h2a1 1 0 011 1v17a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1zm14 7H5v10h14V10zM7 5v2h2V5H7zm8 0v2h2V5H7z',
  dashboard: 'M3 3h8v10H3V3zm10 0h8v6h-8V3zM3 15h8v6H3v-6zm10-4h8v10h-8V11z',
  report: 'M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 12h8v-2H8v2zm0 4h8v-2H8v2z',
  logout: 'M10 2h9a1 1 0 011 1v18a1 1 0 01-1 1h-9v-2h8V4H9v-2H8zM6 12l-5 3 5 3v-2h4v-2H6v-2z',
  search: 'M10 2a8 8 0 105.3 14l5.3 5.4 1.4-1.4-5.3-5.4A8 8 0 0010 2zm0 2a6 6 0 110 12 6 6 0 010-12z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5z',
  edit: 'M3 17.2V21h3.8L17.9 9.9l-3.8-3.8L3 17.2zM20.7 7a1 1 0 000-1.4l-2.3-2.3a1 1 0 00-1.4 0l-1.8 1.8 3.8 3.8 1.7-1.9z',
  trash: 'M6 7h12l-1 14H7L6 7zm3-5h6l1 2h4v2H4V4h4l1-2z',
  close: 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4L12 13.4 6.4 19 5 17.6 10.6 12 5 6.4 6.4 19z',
  menu: 'M3 5h18v2H3V5zm0 6h18v2H3v-2zm0 6h18v2H3v-2z',
  alert: 'M12 2a10 10 0 110 20 10 10 0 010-20zm-1 5v6h2V7h-2zm0 8v2h2v-2h-2z',
  check: 'M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 12-12-1.4-1.4-10.6 10.6z',
  eye: 'M12 5c5 0 9.3 3 11 7-1.7 4-6 7-11 7S2.7 16 1 12c1.7-4 6-7 11-7zm0 3a4 4 0 100 8 4 4 0 000-8z',
  shield: 'M12 1l9 4v6c0 5.5-3.8 10.7-9 12-5.2-1.3-9-6.5-9-12V5l9-4z',
  download: 'M12 3v10m0 0l-3.5-3.5M12 13l3.5-3.5M4 17h16v4H4v-4z M9 11l3 3 3-3M5 21h14M12 15V3',
  upload: 'M9 14l3-3 3 3M5 21h14M12 11v8M4 17h16v4H4v-4z',
  backup: 'M12 3a9 9 0 019 9h-3l-4.5 5L9 12h3a6 6 0 100-6V3zM3 12a9 9 0 009 9v-3a6 6 0 01-6-6H3z',
  device: 'M7 2h10a1 1 0 011 1v18a1 1 0 01-1 1H7a1 1 0 01-1-1V3a1 1 0 011-1zm1 4v10h8V6H8zm4 13a1 1 0 100-2 1 1 0 000 2z',
  building: 'M3 21V5a2 2 0 012-2h8a2 2 0 012 2v16h4v-8h2v8a1 1 0 01-1 1H2a1 1 0 01-1-1zm4-14v2h2V7H7zm4 0v2h2V7h-2zm-4 4v2h2v-2H7zm4 0v2h2v-2h-2z',
  time: 'M12 2a10 10 0 110 20 10 10 0 010-20zm0 2a8 8 0 100 16 8 8 0 000-16zm1 3v5.6l4 2.4-1 1.6-5-3V7h2z',
};

export function Icon({ name, size = 18, className = '' }: { name: string; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={ICONS[name] || ICONS.bus} />
    </svg>
  );
}

export function StatCard({ label, value, sub, tone = 'navy', icon }: {
  label: string; value: string; sub?: string; tone?: 'navy' | 'gold' | 'green' | 'red' | 'blue'; icon?: string;
}) {
  return (
    <div className={`stat-card tone-${tone}`}>
      {icon && <div className="stat-icon"><Icon name={icon} size={22} /></div>}
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ text, onConfirm, onCancel, danger = true }: {
  text: string; onConfirm: () => void; onCancel: () => void; danger?: boolean;
}) {
  return (
    <Modal title="Xaqiiji / Confirm" onClose={onCancel}>
      <p style={{ marginBottom: 18 }}>{text}</p>
      <div className="form-actions">
        <button className="btn ghost" onClick={onCancel}>Jooji / Cancel</button>
        <button className={`btn ${danger ? 'red' : ''}`} onClick={onConfirm}>Haa, Xaqiiji</button>
      </div>
    </Modal>
  );
}

export function Badge({ text, tone = 'gray' }: { text: string; tone?: 'green' | 'red' | 'gold' | 'blue' | 'gray' }) {
  return <span className={`badge badge-${tone}`}>{text}</span>;
}

export function Spinner() {
  return <div className="spinner" />;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="page-header">
      <h2>{title}</h2>
      <div className="page-actions">{children}</div>
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="empty-state">{text}</div>;
}
