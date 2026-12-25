import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { api } from '../services/api.js';

export default function Preferences() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState(user.preferences);
  const [message, setMessage] = useState('');

  const save = async (e) => {
    e.preventDefault();
    try {
      setUser(await api('/auth/preferences', { method: 'PATCH', body: { theme: form.theme, refreshSeconds: Number(form.refreshSeconds) } }));
      setMessage('Préférences enregistrées');
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <form className="card narrow" onSubmit={save}>
      <h1>Préférences</h1>
      <label>Thème
        <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
          <option value="clair">Clair</option>
          <option value="sombre">Sombre</option>
        </select>
      </label>
      <label>Actualisation du tableau de bord (secondes)
        <input type="number" min="1" max="60" value={form.refreshSeconds} onChange={(e) => setForm({ ...form, refreshSeconds: e.target.value })} />
      </label>
      <button>Enregistrer</button>
      {message && <p>{message}</p>}
    </form>
  );
}
