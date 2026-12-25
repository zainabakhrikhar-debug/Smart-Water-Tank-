import { useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { api } from '../../services/api.js';
import { dateTime } from '../../services/format.js';
import { usePolling } from '../../services/usePolling.js';

const EMPTY = { username: '', password: '', role: 'USER' };

export default function Users() {
  const { user: me } = useAuth();
  const { data, error, reload } = usePolling(() => api('/users'), 0);
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const run = async (promise, done) => {
    try {
      await promise;
      setMessage(done);
      reload();
      return true;
    } catch (e) {
      setMessage(e.message);
      return false;
    }
  };

  const create = async (e) => {
    e.preventDefault();
    if (await run(api('/users', { method: 'POST', body: form }), 'Utilisateur créé')) setForm(EMPTY);
  };

  return (
    <>
      <form className="card" onSubmit={create}>
        <h1>Créer un utilisateur</h1>
        <div className="row">
          <label>Nom<input name="username" value={form.username} onChange={change} minLength={3} maxLength={20} pattern="[a-zA-Z0-9_.\-]+" required /></label>
          <label>Mot de passe (8 caractères minimum)<input name="password" type="password" autoComplete="new-password" value={form.password} onChange={change} minLength={8} required /></label>
          <label>Rôle<select name="role" value={form.role} onChange={change}><option>USER</option><option>ADMIN</option></select></label>
          <button>Créer</button>
        </div>
        {(message || error) && <p>{message || error}</p>}
      </form>
      <section className="card">
        <h2>Utilisateurs</h2>
        <DataTable
          rows={data}
          columns={[
            { title: 'Nom', render: (u) => u.username },
            {
              title: 'Rôle',
              render: (u) => (
                <select aria-label={`Rôle de ${u.username}`} value={u.role} disabled={u.id === me.id} onChange={(e) => run(api(`/users/${u.id}`, { method: 'PATCH', body: { role: e.target.value } }), 'Rôle modifié')}>
                  <option>USER</option><option>ADMIN</option>
                </select>
              ),
            },
            { title: 'Créé le', render: (u) => dateTime(u.createdAt) },
            {
              title: '',
              render: (u) => u.id !== me.id && (
                <button className="danger" onClick={() => window.confirm(`Supprimer ${u.username} ?`) && run(api(`/users/${u.id}`, { method: 'DELETE' }), 'Utilisateur supprimé')}>Supprimer</button>
              ),
            },
          ]}
        />
      </section>
    </>
  );
}
