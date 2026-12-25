import { useAuth } from '../contexts/AuthContext.jsx';
import DataTable from '../components/DataTable.jsx';
import { api } from '../services/api.js';
import { COMMANDS, dateTime } from '../services/format.js';
import { usePolling } from '../services/usePolling.js';

export default function Commands() {
  const { isAdmin } = useAuth();
  const { data, error } = usePolling(() => api('/commands'), 5);
  return (
    <section className="card">
      <h1>{isAdmin ? 'Toutes les commandes' : 'Mes commandes'}</h1>
      {error && <p className="error">{error}</p>}
      <DataTable
        rows={data}
        empty="Aucune commande"
        columns={[
          { title: 'Date', render: (c) => dateTime(c.createdAt) },
          { title: 'Réservoir', render: (c) => c.tank?.name || '–' },
          { title: 'Commande', render: (c) => COMMANDS[c.value] },
          { title: 'Utilisateur', render: (c) => c.username },
          { title: 'État', render: (c) => (c.status === 'confirmed' ? "Confirmée par l'ESP32" : 'Envoyée') },
        ]}
      />
    </section>
  );
}
