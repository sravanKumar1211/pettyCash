import React from 'react';
import { Link } from 'react-router-dom';
import { FiLock, FiArrowLeft } from 'react-icons/fi';

const Unauthorized = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center space-y-6">
      <div className="h-20 w-20 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center text-4xl shadow-lg border border-rose-100 dark:border-rose-900/50 animate-bounce">
        <FiLock />
      </div>
      <div className="space-y-2 max-w-md">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Access Denied</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          You do not have the required administrative permissions to access this page. Please contact your system administrator if you believe this is an error.
        </p>
      </div>
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white font-bold rounded-xl text-xs shadow-md hover:bg-primary-dark transition"
      >
        <FiArrowLeft className="text-sm" />
        Return to Dashboard
      </Link>
    </div>
  );
};

export default Unauthorized;
