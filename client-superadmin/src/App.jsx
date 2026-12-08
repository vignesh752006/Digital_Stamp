import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AddBusinessPage from './pages/AddBusinessPage';
import EditBusinessPage from './pages/EditBusinessPage';
import PlatformReportsPage from './pages/PlatformReportsPage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />

        {/* Protected — renders layout + nested pages */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard"          element={<DashboardPage />} />
          <Route path="/businesses/new"     element={<AddBusinessPage />} />
          <Route path="/businesses/:id/edit" element={<EditBusinessPage />} />
          <Route path="/reports"            element={<PlatformReportsPage />} />
        </Route>

        {/* Default redirect */}
        <Route path="/"  element={<Navigate to="/dashboard" replace />} />
        <Route path="*"  element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  );
}

