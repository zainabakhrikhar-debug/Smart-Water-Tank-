import { useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import { api } from '../../services/api.js';
import { dateTime } from '../../services/format.js';
import { usePolling } from '../../services/usePolling.js';

const ACTIONS = ['CONNEXION', 'ACCES_INTERDIT', 'COMMANDE', 'UTILISATEUR_CREE', 'UTILISATEUR_MODIFIE', 'UTILISATEUR_SUPPRIME',
  'RESERVOIR_CREE', 'RESERVOIR_MODIFIE', 'RESERVOIR_SUPPRIME', 'ESP32_CREE', 'ESP32_MODIFIE', 'ESP32_SUPPRIME', 'ALERTE_ACQUITTEE'];

export default function Audit() {
  const [action, setAction] = useState('');
  const { data, error } = usePolling(() => api(`/audit?action=${action}`), 5, [action]);
  return (
    <section className="card">
      <h1>Journal d'audit</h1>
      <label className="narrow">Action
        <select value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">Toutes</option>
          {ACTIONS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </label>
      {error && <p className="error">{error}</p>}
      <DataTable
        rows={data}
        columns={[
          { title: 'Date', render: (a) => dateTime(a.createdAt) },
          { title: 'Utilisateur', render: (a) => a.username },
          { title: 'Action', render: (a) => a.action },
          { title: 'Détail', render: (a) => a.target || '–' },
          { title: 'Résultat', render: (a) => <span className={a.result === 'ok' ? 'pill ok' : 'pill bad'}>{a.result === 'ok' ? 'OK' : 'Refusé'}</span> },
        ]}
      />
    </section>
  );
}
