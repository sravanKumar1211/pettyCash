import React from 'react';
import { motion } from 'framer-motion';
import { selectCurrentUser } from '../store/slices/authSlice';
import { useSelector } from 'react-redux';
import { Navigate, Outlet } from 'react-router-dom';

const AuthLayout = () => {
  const user = useSelector(selectCurrentUser);

  // Redirect if logged in
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-tr from-slate-100 via-slate-50 to-primary-10/40 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-slate-200 border border-slate-100 overflow-hidden"
      >
        <div className="p-8">
          {/* Header branding */}
          <div className="flex flex-col items-center mb-8">
            <div className="h-14 w-14 bg-primary text-white rounded-2xl flex items-center justify-center font-bold text-2xl shadow-lg shadow-primary-10/50 mb-3">
              P
            </div>
            <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight">PettyCash</h1>
            <p className="text-slate-500 text-xs mt-1 uppercase tracking-wider font-semibold">Phase 1 Portal</p>
          </div>

          <Outlet />
        </div>
      </motion.div>
    </div>
  );
};

export default AuthLayout;
