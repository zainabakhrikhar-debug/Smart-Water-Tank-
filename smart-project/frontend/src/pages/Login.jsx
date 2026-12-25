import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await login(form.username, form.password);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form className="card login" onSubmit={submit}>
      <h1>Smart Water Tank</h1>
      <label>Nom d'utilisateur<input name="username" autoComplete="username" value={form.username} onChange={change} required /></label>
      <label>Mot de passe<input name="password" type="password" autoComplete="current-password" value={form.password} onChange={change} required /></label>
      {error && <p className="error">{error}</p>}
      <button>Se connecter</button>
    </form>
  );
}
