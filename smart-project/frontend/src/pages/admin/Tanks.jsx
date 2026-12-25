import { useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import { api } from '../../services/api.js';
import { usePolling } from '../../services/usePolling.js';

const EMPTY = {
  code: '', name: '', zone: '', capacityLiters: 1000, device: '', users: [],
  thresholds: { alertLow: 15, pumpOn: 20, pumpOff: 90, alertHigh: 95 },
};
const LABELS = { alertLow: 'Alerte basse', pumpOn: 'Pompe ON', pumpOff: 'Pompe OFF', alertHigh: 'Alerte haute' };

export default function Tanks() {
  const { data, error, reload } = usePolling(
    () => Promise.all([api('/tanks'), api('/devices'), api('/users')]).then(([tanks, devices, users]) => ({ tanks, devices, users })), 0);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const reset = () => { setForm(EMPTY); setEditing(null); };

  const submit = async (e) => {
    e.preventDefault();
    const body = {
      ...form,
      capacityLiters: Number(form.capacityLiters),
      thresholds: Object.fromEntries(Object.entries(form.thresholds).map(([k, v]) => [k, Number(v)])),
    };
    try {
      await api(editing ? `/tanks/${editing}` : '/tanks', { method: editing ? 'PATCH' : 'POST', body });
      setMessage('Réservoir enregistré');
      reset();
      reload();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const edit = (t) => {
    setEditing(t.id);
    setMessage('');
    setForm({ code: t.code, name: t.name, zone: t.zone, capacityLiters: t.capacityLiters, device: t.device.id, users: t.users, thresholds: { ...t.thresholds } });
    window.scrollTo(0, 0);
  };
  const remove = (t) => window.confirm(`Supprimer ${t.name} et tout son historique ?`) &&
    api(`/tanks/${t.id}`, { method: 'DELETE' }).then(() => { setMessage('Réservoir supprimé'); reload(); }).catch((e) => setMessage(e.message));
  const toggle = (id) => setForm({ ...form, users: form.users.includes(id) ? form.users.filter((u) => u !== id) : [...form.users, id] });

  const users = (data?.users || []).filter((u) => u.role === 'USER');
  const nameOf = (id) => data.users.find((u) => u.id === id)?.username;

  return (
    <>
      <form className="card" onSubmit={submit}>
        <h1>{editing ? 'Modifier le réservoir' : 'Ajouter un réservoir'}</h1>
        <div className="row">
          <label>Code envoyé par l'ESP32<input name="code" value={form.code} onChange={change} maxLength={5} pattern="[A-Za-z0-9]+" required /></label>
          <label>Nom<input name="name" value={form.name} onChange={change} required /></label>
          <label>Zone<input name="zone" value={form.zone} onChange={change} /></label>
          <label>Capacité (L)<input name="capacityLiters" type="number" min="1" value={form.capacityLiters} onChange={change} required /></label>
          <label>ESP32
            <select name="device" value={form.device} onChange={change} required>
              <option value="">Choisir…</option>
              {(data?.devices || []).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Seuils (%)</legend>
          <div className="row">
            {Object.keys(LABELS).map((k) => (
              <label key={k}>{LABELS[k]}
                <input type="number" min="0" max="100" value={form.thresholds[k]} required
                  onChange={(e) => setForm({ ...form, thresholds: { ...form.thresholds, [k]: e.target.value } })} />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Utilisateurs autorisés</legend>
          <div className="row">
            {users.map((u) => <label key={u.id} className="check"><input type="checkbox" checked={form.users.includes(u.id)} onChange={() => toggle(u.id)} />{u.username}</label>)}
            {!users.length && <span className="muted">Aucun compte USER pour le moment</span>}
          </div>
        </fieldset>
        <div className="row">
          <button>Enregistrer</button>
          {editing && <button type="button" className="light" onClick={reset}>Annuler</button>}
        </div>
        {(message || error) && <p>{message || error}</p>}
      </form>
      <section className="card">
        <h2>Réservoirs</h2>
        <DataTable
          rows={data?.tanks}
          columns={[
            { title: 'Code', render: (t) => t.code },
            { title: 'Nom', render: (t) => t.name },
            { title: 'Zone', render: (t) => t.zone || '–' },
            { title: 'ESP32', render: (t) => t.device?.name },
            { title: 'Seuils', render: (t) => `${t.thresholds.alertLow} / ${t.thresholds.pumpOn} / ${t.thresholds.pumpOff} / ${t.thresholds.alertHigh}` },
            { title: 'Utilisateurs', render: (t) => t.users.map(nameOf).filter(Boolean).join(', ') || '–' },
            { title: '', render: (t) => <div className="row"><button className="light" onClick={() => edit(t)}>Modifier</button><button className="danger" onClick={() => remove(t)}>Supprimer</button></div> },
          ]}
        />
      </section>
    </>
  );
}
