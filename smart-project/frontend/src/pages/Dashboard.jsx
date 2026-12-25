import { useAuth } from '../contexts/AuthContext.jsx';
import TankCard from '../components/TankCard.jsx';
import { api } from '../services/api.js';
import { usePolling } from '../services/usePolling.js';

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { data: tanks, error, reload } = usePolling(() => api('/tanks'), user.preferences.refreshSeconds);
  const offline = [...new Set((tanks || []).filter((t) => !t.device?.online).map((t) => t.device?.name))];

  return (
    <>
      <h1>Tableau de bord</h1>
      {error && <p className="banner">{error}</p>}
      {offline.length > 0 && <p className="banner">ESP32 HORS LIGNE : {offline.join(', ')}. Les commandes sont désactivées.</p>}
      {tanks && !tanks.length && (
        <p className="card">{isAdmin ? 'Aucun réservoir. Ajoutez-en un dans « Réservoirs ».' : "Aucun réservoir ne vous est attribué. Demandez à l'administrateur."}</p>
      )}
      <div className="grid">{(tanks || []).map((t) => <TankCard key={t.id} tank={t} onChange={reload} />)}</div>
    </>
  );
}
