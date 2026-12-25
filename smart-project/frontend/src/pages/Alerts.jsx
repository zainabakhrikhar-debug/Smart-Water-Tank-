import { useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import { api } from '../services/api.js';
import { dateTime } from '../services/format.js';
import { usePolling } from '../services/usePolling.js';

export default function Alerts() {
  const { data, error, reload } = usePolling(() => api('/alerts'), 5);
  const [failure, setFailure] = useState('');
  const ack = (id) => api(`/alerts/${id}/ack`, { method: 'PATCH' }).then(reload).catch((e) => setFailure(e.message));

  return (
    <section className="card">
      <h1>Alertes</h1>
      {(error || failure) && <p className="error">{error || failure}</p>}
      <DataTable
        rows={data}
        empty="Aucune alerte"
        columns={[
          { title: 'Date', render: (a) => dateTime(a.createdAt) },
          { title: 'Alerte', render: (a) => a.message },
          {
            title: 'État',
            render: (a) => (a.acknowledged ? `Vue par ${a.acknowledgedBy}` : <button className="light" onClick={() => ack(a._id)}>Marquer comme vue</button>),
          },
        ]}
      />
    </section>
  );
}
