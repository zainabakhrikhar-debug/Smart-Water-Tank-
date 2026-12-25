import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import TankHistory from './pages/TankHistory.jsx';
import Alerts from './pages/Alerts.jsx';
import Commands from './pages/Commands.jsx';
import Preferences from './pages/Preferences.jsx';
import Users from './pages/admin/Users.jsx';
import Devices from './pages/admin/Devices.jsx';
import Tanks from './pages/admin/Tanks.jsx';
import Audit from './pages/admin/Audit.jsx';

export default function App() {
  const { user, isAdmin } = useAuth();
  if (!user) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="reservoirs/:id" element={<TankHistory />} />
        <Route path="alertes" element={<Alerts />} />
        <Route path="commandes" element={<Commands />} />
        <Route path="preferences" element={<Preferences />} />
        {isAdmin && (
          <>
            <Route path="admin/utilisateurs" element={<Users />} />
            <Route path="admin/esp32" element={<Devices />} />
            <Route path="admin/reservoirs" element={<Tanks />} />
            <Route path="admin/audit" element={<Audit />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
