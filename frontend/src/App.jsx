import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from './store/slices/authSlice';
import { ThemeProvider } from './context/ThemeContext';

// Layouts
import AuthLayout from './layouts/AuthLayout';
import DashboardLayout from './layouts/DashboardLayout';

// Lazy Loaded Views (Code Splitting)
const Login = lazy(() => import('./views/Login'));
const Register = lazy(() => import('./views/Register'));
const VerifyEmail = lazy(() => import('./views/VerifyEmail'));
const ForgotPassword = lazy(() => import('./views/ForgotPassword'));
const ResetPassword = lazy(() => import('./views/ResetPassword'));
const Dashboard = lazy(() => import('./views/Dashboard'));
const Profile = lazy(() => import('./views/Profile'));
const WalletDashboard = lazy(() => import('./views/WalletDashboard'));
const ReportsHub = lazy(() => import('./views/ReportsHub'));
const AdminSettings = lazy(() => import('./views/AdminSettings'));
const AuditLogsView = lazy(() => import('./views/AuditLogsView'));
const Unauthorized = lazy(() => import('./views/Unauthorized'));

const PageFallback = () => (
  <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
    <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
    <p className="text-slate-500 font-medium text-xs">Loading Petty Cash Suite...</p>
  </div>
);

function App() {
  const user = useSelector(selectCurrentUser);

  return (
    <ThemeProvider>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Public Authentication routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>

          {/* Protected Application routes */}
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/wallet-dashboard" element={<WalletDashboard />} />
            <Route path="/reports" element={<ReportsHub />} />
            <Route
              path="/admin"
              element={user?.role === 'Principal' ? <AdminSettings /> : <Unauthorized />}
            />
            <Route
              path="/audit-logs"
              element={user?.role === 'Principal' || user?.role === 'Finance Head' ? <AuditLogsView /> : <Unauthorized />}
            />
            <Route path="/profile" element={<Profile />} />
          </Route>

          {/* Catch-all navigation fallback */}
          <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
        </Routes>
      </Suspense>
    </ThemeProvider>
  );
}

export default App;
