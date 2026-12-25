import { useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import { api } from '../../services/api.js';
import { dateTime } from '../../services/format.js';
import { usePolling } from '../../services/usePolling.js';

const EMPTY = { deviceId: '', name: '', location: '' };

export default function Devices() {
  const { data, error, reload } = usePolling(() => api('/devices'), 5);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const reset = () => { setForm(EMPTY); setEditing(null); };

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api(editing ? `/devices/${editing}` : '/devices', { method: editing ? 'PATCH' : 'POST', body: form });
      setMessage('ESP32 enregistré');
      reset();
      reload();
    } catch (err) {
      setMessage(err.message);
    }
  };
  const remove = (d) => window.confirm(`Supprimer ${d.name} ?`) &&
    api(`/devices/${d._id}`, { method: 'DELETE' }).then(() => { setMessage('ESP32 supprimé'); reload(); }).catch((e) => setMessage(e.message));

  return (
    <>
      <form className="card" onSubmit={submit}>
        <h1>{editing ? "Modifier l'ESP32" : 'Ajouter un ESP32'}</h1>
        <div className="row">
          <label>deviceId<input name="deviceId" value={form.deviceId} onChange={change} minLength={3} pattern="[a-zA-Z0-9_\-]+" required /></label>
          <label>Nom<input name="name" value={form.name} onChange={change} required /></label>
          <label>Lieu<input name="location" value={form.location} onChange={change} /></label>
          <button>Enregistrer</button>
          {editing && <button type="button" className="light" onClick={reset}>Annuler</button>}
        </div>
        {(message || error) && <p>{message || error}</p>}
      </form>
      <section className="card">
        <h2>ESP32</h2>
        <DataTable
          rows={data}
          columns={[
            { title: 'deviceId', render: (d) => d.deviceId },
            { title: 'Nom', render: (d) => d.name },
            { title: 'Lieu', render: (d) => d.location || '–' },
            { title: 'État', render: (d) => <span className={d.online ? 'pill ok' : 'pill bad'}>{d.online ? 'En ligne' : 'Hors ligne'}</span> },
            { title: 'Dernière mesure', render: (d) => dateTime(d.lastSeen) },
            {
              title: '',
              render: (d) => (
                <div className="row">
                  <button className="light" onClick={() => { setEditing(d._id); setForm({ deviceId: d.deviceId, name: d.name, location: d.location }); }}>Modifier</button>
                  <button className="danger" onClick={() => remove(d)}>Supprimer</button>
                </div>
              ),
            },
          ]}
        />
      </section>
    </>
  );
}
