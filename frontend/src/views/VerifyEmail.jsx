import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import api from '../services/api';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setStatus('error');
      setErrorMsg('Verification token is missing.');
      return;
    }

    const verify = async () => {
      try {
        await api.get(`/auth/verify-email?token=${token}`);
        setStatus('success');
      } catch (err) {
        setStatus('error');
        setErrorMsg(err.response?.data?.message || 'Email verification failed or token expired.');
      }
    };

    verify();
  }, [searchParams]);

  return (
    <div className="text-center">
      {status === 'verifying' && (
        <div className="space-y-4">
          <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-slate-600 font-medium">Verifying your email address...</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4">
          <div className="text-emerald-500 text-5xl">✓</div>
          <h2 className="text-xl font-bold text-slate-800">Email Verified!</h2>
          <p className="text-slate-500 text-sm">Your account is active. You can now sign in using your credentials.</p>
          <Link
            to="/login"
            className="block w-full bg-primary hover:bg-primary-dark text-white font-bold py-3.5 px-4 rounded-xl shadow-lg transition-all"
          >
            Go to Login
          </Link>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4">
          <div className="text-red-500 text-5xl">⚠️</div>
          <h2 className="text-xl font-bold text-slate-800">Verification Failed</h2>
          <p className="text-red-600 text-sm">{errorMsg}</p>
          <Link
            to="/login"
            className="block w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3.5 px-4 rounded-xl transition-all"
          >
            Back to Login
          </Link>
        </div>
      )}
    </div>
  );
};

export default VerifyEmail;
