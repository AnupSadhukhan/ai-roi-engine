import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { getToken, useToasts } from './hooks/useApi';
import Layout from './components/Layout';
import Login from './pages/Login';
import Setup from './pages/Setup';
import Dashboard from './pages/Dashboard';
import Metrics from './pages/Metrics';
import ROIAnalysis from './pages/ROIAnalysis';
import Benchmarks from './pages/Benchmarks';
import Settings from './pages/Settings';
import { X, CheckCircle, AlertTriangle, Info } from 'lucide-react';

function ProtectedRoute({ children }) {
  const token = getToken();
  const location = useLocation();
  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return children;
}

function ToastContainer() {
  const { toasts, dismiss } = useToasts();
  const iconMap = {
    error: <AlertTriangle className="w-5 h-5 text-danger-500" />,
    success: <CheckCircle className="w-5 h-5 text-success-500" />,
    info: <Info className="w-5 h-5 text-brand-500" />,
  };
  const bgMap = {
    error: 'border-danger-200 bg-danger-50',
    success: 'border-success-200 bg-success-50',
    info: 'border-brand-200 bg-brand-50',
  };

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast-enter flex items-start gap-3 p-4 rounded-lg border shadow-lg ${bgMap[t.type] || bgMap.error}`}
        >
          {iconMap[t.type] || iconMap.error}
          <p className="text-sm text-gray-800 flex-1">{t.message}</p>
          <button onClick={() => dismiss(t.id)} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  return (
    <>
      <ToastContainer />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/setup"
          element={
            <ProtectedRoute>
              <Setup />
            </ProtectedRoute>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="metrics" element={<Metrics />} />
          <Route path="roi" element={<ROIAnalysis />} />
          <Route path="benchmarks" element={<Benchmarks />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
