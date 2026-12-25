import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  return (
    <>
      <header>
        <strong>Smart Water Tank</strong>
        <nav>
          <NavLink to="/" end>Tableau de bord</NavLink>
          <NavLink to="/alertes">Alertes</NavLink>
          <NavLink to="/commandes">Commandes</NavLink>
          {isAdmin && (
            <>
              <NavLink to="/admin/reservoirs">Réservoirs</NavLink>
              <NavLink to="/admin/esp32">ESP32</NavLink>
              <NavLink to="/admin/utilisateurs">Utilisateurs</NavLink>
              <NavLink to="/admin/audit">Audit</NavLink>
            </>
          )}
          <NavLink to="/preferences">Préférences</NavLink>
        </nav>
        <div className="who">
          <span>{user.username}</span>
          <span className="badge">{user.role}</span>
          <button className="light" onClick={logout}>Déconnexion</button>
        </div>
      </header>
      <main><Outlet /></main>
    </>
  );
}
