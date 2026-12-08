import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider }     from './context/AuthContext';
import ProtectedRoute       from './components/ProtectedRoute';
import DashboardLayout      from './components/DashboardLayout';
import LoginPage            from './pages/LoginPage';
import DashboardPage        from './pages/DashboardPage';
import CustomersPage        from './pages/CustomersPage';
import StampsPage           from './pages/StampsPage';
import StaffPage            from './pages/StaffPage';
import SettingsPage         from './pages/SettingsPage';
import NotificationsPage    from './pages/NotificationsPage';
import ReportsPage          from './pages/ReportsPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route index                  element={<DashboardPage />} />
            <Route path="/customers"      element={<CustomersPage />} />
            <Route path="/stamps"         element={<StampsPage />} />
            <Route path="/staff"          element={<StaffPage />} />
            <Route path="/reports"        element={<ReportsPage />} />
            <Route path="/notifications"  element={<NotificationsPage />} />
            <Route path="/settings"       element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
