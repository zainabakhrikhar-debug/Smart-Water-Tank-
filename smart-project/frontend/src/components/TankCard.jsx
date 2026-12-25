import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { MODES, SOURCES, duration } from '../services/format.js';

const ALERTS = { low: 'Presque vide', high: 'Presque plein' };

function autonomyText({ state, autonomy, thresholds }) {
  if (!autonomy) return 'calcul en cours…';
  if (state.pump) return autonomy.toFullS === null ? 'calcul en cours…' : `${thresholds.pumpOff} % dans ${duration(autonomy.toFullS)}`;
  if (autonomy.toEmptyS === null) return 'calcul en cours…';
  return `${thresholds.pumpOn} % dans ${duration(autonomy.toPumpOnS)}, vide dans ${duration(autonomy.toEmptyS)}`;
}

export default function TankCard({ tank, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { state, thresholds, device } = tank;
  const online = Boolean(device?.online);

  const send = async (type, value) => {
    setBusy(true);
    setError('');
    try {
      await api(`/tanks/${tank.id}/commands`, { method: 'POST', body: { type, value } });
      setTimeout(onChange, 700);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const manual = state?.mode === 'manual';
  return (
    <section className="card">
      <div className="row between">
        <h2>{tank.name}</h2>
        <span className={online ? 'pill ok' : 'pill bad'}>{online ? 'En ligne' : 'Hors ligne'}</span>
      </div>

      {!state ? (
        <p className="muted">Aucune mesure reçue pour le moment.</p>
      ) : (
        <div className="tank-body">
          <div className="tank" role="img" aria-label={`Niveau ${state.level} %`}>
            <div className={`water ${state.alert}`} style={{ height: `${state.level}%` }} />
            <i style={{ bottom: `${thresholds.pumpOff}%` }} />
            <i style={{ bottom: `${thresholds.pumpOn}%` }} />
          </div>
          <div>
            <p className="level">{state.level.toFixed(1)} %</p>
            <dl>
              <dt>Volume</dt><dd>{Math.round((state.level / 100) * tank.capacityLiters)} L sur {tank.capacityLiters} L</dd>
              <dt>Pompe</dt><dd>{state.pump ? 'ON' : 'OFF'}</dd>
              <dt>Mode</dt><dd>{MODES[state.mode]}</dd>
              <dt>Autonomie</dt><dd>{online ? autonomyText(tank) : '–'}</dd>
              <dt>Source</dt><dd>{SOURCES[state.source]}</dd>
            </dl>
            {state.alert !== 'none' && <p className="pill bad">{ALERTS[state.alert]}</p>}
          </div>
        </div>
      )}

      <div className="row">
        <button disabled={busy || !online || !manual} onClick={() => send('mode', 'auto')}>Auto</button>
        <button disabled={busy || !online || manual || !state} onClick={() => send('mode', 'manual')}>Manuel</button>
        <button disabled={busy || !online || !manual || state.pump} onClick={() => send('pump', 'on')}>Pompe ON</button>
        <button disabled={busy || !online || !manual || !state.pump} onClick={() => send('pump', 'off')}>Pompe OFF</button>
        <Link to={`/reservoirs/${tank.id}`}>Historique</Link>
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
