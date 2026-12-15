import { useMemo, useState } from 'react';
import { useCollection } from '../lib/data';
import { fmtDateTime } from '../lib/format';
import { branchName } from '../lib/types';
import { PageHeader, Badge, Icon, EmptyState, Spinner } from '../components/ui';

const ACTION_TONE: Record<string, 'green' | 'red' | 'gold' | 'blue' | 'gray'> = {
  create: 'green', update: 'blue', delete: 'red', payment: 'gold',
};

export default function Activity() {
  const { rows, loading } = useCollection('activityLogs', 'timestamp');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search) return rows;
    const s = search.toLowerCase();
    return rows.filter((r) =>
      r.action?.toLowerCase().includes(s) || r.collection?.toLowerCase().includes(s) ||
      r.deviceName?.toLowerCase().includes(s) || r.detail?.toLowerCase().includes(s));
  }, [rows, search]);

  return (
    <>
      <PageHeader title="Diiwaanka Hawsha / Activity Log" />
      <div className="card">
        <div className="filters">
          <div className="search-box">
            <Icon name="search" size={15} />
            <input placeholder="Raadi hawlaha..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {loading ? <Spinner /> : filtered.length === 0 ? <EmptyState text="Hawl ma jirto." /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Waqti</th><th>Hawl</th><th>Collection</th><th>Laanta</th><th>Aaladda</th><th>Faahfaahin</th></tr></thead>
              <tbody>
                {filtered.slice(0, 500).map((r) => (
                  <tr key={r.id}>
                    <td>{fmtDateTime(r.timestamp)}</td>
                    <td><Badge text={r.action} tone={ACTION_TONE[r.action] || 'gray'} /></td>
                    <td>{r.collection}</td>
                    <td>{r.branchId ? branchName(r.branchId) : '—'}</td>
                    <td className="hint">{r.deviceName || r.deviceId?.slice(0, 8) || '—'}</td>
                    <td style={{ whiteSpace: 'normal', maxWidth: 340, fontSize: 12 }}>{r.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
