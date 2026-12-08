import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute    from './components/ProtectedRoute';
import AppShell          from './components/AppShell';
import JoinPage          from './pages/JoinPage';
import AuthPage          from './pages/AuthPage';
import AuthCompletePage  from './pages/AuthCompletePage';
import CardPage          from './pages/CardPage';
import HistoryPage       from './pages/HistoryPage';
import ProfilePage       from './pages/ProfilePage';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* ── Public ── */}
        <Route path="/join/:qrCodeValue" element={<JoinPage />} />
        <Route path="/auth"              element={<AuthPage />} />
        <Route path="/auth/complete"     element={<AuthCompletePage />} />

        {/* ── Protected — app shell wraps all inner tabs ── */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index           element={<CardPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* ── Fallback ── */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
