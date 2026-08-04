import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectCurrentUser, updateUser } from '../store/slices/authSlice';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../services/api';

const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(1, 'Confirm password is required'),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords must match',
  path: ['confirmPassword'],
});

const changeEmailSchema = z.object({
  newEmail: z.string().email('Please enter a valid email address'),
});

const verifyOtpSchema = z.object({
  otp: z.string().length(6, 'OTP must be exactly 6 digits'),
});

const Profile = () => {
  const user = useSelector(selectCurrentUser);
  const dispatch = useDispatch();

  // Status message states
  const [profileMsg, setProfileMsg] = useState(null);
  const [passwordMsg, setPasswordMsg] = useState(null);
  const [emailMsg, setEmailMsg] = useState(null);
  const [showOtpField, setShowOtpField] = useState(false);
  const [tempNewEmail, setTempNewEmail] = useState('');

  const { register: profReg, handleSubmit: profSubmit, formState: { errors: profErrors } } = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name: user.name },
  });

  const { register: passReg, handleSubmit: passSubmit, formState: { errors: passErrors }, reset: passReset } = useForm({
    resolver: zodResolver(changePasswordSchema),
  });

  const { register: emailReg, handleSubmit: emailSubmit, formState: { errors: emailErrors } } = useForm({
    resolver: zodResolver(changeEmailSchema),
  });

  const { register: otpReg, handleSubmit: otpSubmit, formState: { errors: otpErrors } } = useForm({
    resolver: zodResolver(verifyOtpSchema),
  });

  const onUpdateProfile = async (data) => {
    setProfileMsg(null);
    try {
      const res = await api.put('/users/profile', data);
      dispatch(updateUser(res.data.data));
      setProfileMsg({ type: 'success', text: 'Profile name updated successfully!' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.response?.data?.message || 'Failed to update profile.' });
    }
  };

  const onChangePassword = async (data) => {
    setPasswordMsg(null);
    try {
      await api.put('/users/change-password', data);
      setPasswordMsg({ type: 'success', text: 'Password changed successfully!' });
      passReset();
    } catch (err) {
      setPasswordMsg({ type: 'error', text: err.response?.data?.message || 'Failed to change password.' });
    }
  };

  const onRequestEmailChange = async (data) => {
    setEmailMsg(null);
    try {
      await api.post('/users/change-email', data);
      setTempNewEmail(data.newEmail);
      setShowOtpField(true);
      setEmailMsg({ type: 'success', text: `OTP sent to your registered email (${user.email}). Please enter it below.` });
    } catch (err) {
      setEmailMsg({ type: 'error', text: err.response?.data?.message || 'Failed to request email change.' });
    }
  };

  const onVerifyEmailOtp = async (data) => {
    setEmailMsg(null);
    try {
      const res = await api.post('/users/verify-email-change', {
        newEmail: tempNewEmail,
        otp: data.otp,
      });
      dispatch(updateUser(res.data.data));
      setEmailMsg({ type: 'success', text: 'Email address updated successfully!' });
      setShowOtpField(false);
      setTempNewEmail('');
    } catch (err) {
      setEmailMsg({ type: 'error', text: err.response?.data?.message || 'Invalid or expired OTP.' });
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      {/* Profile and Email settings */}
      <div className="space-y-8">
        {/* Profile Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-slate-800">Edit Profile</h3>

          {profileMsg && (
            <div className={`p-3 text-sm rounded-xl border ${profileMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
              {profileMsg.text}
            </div>
          )}

          <form onSubmit={profSubmit(onUpdateProfile)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Full Name</label>
              <input
                type="text"
                {...profReg('name')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
              />
              {profErrors.name && <p className="text-xs text-red-500 mt-1">{profErrors.name.message}</p>}
            </div>

            <button type="submit" className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-2.5 rounded-xl text-sm transition">
              Save Profile
            </button>
          </form>
        </div>

        {/* Change Email Card */}
        {user.role === 'Principal' && (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-slate-800">Change Email Address</h3>

            {emailMsg && (
              <div className={`p-3 text-sm rounded-xl border ${emailMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
                {emailMsg.text}
              </div>
            )}

            {!showOtpField ? (
              <form onSubmit={emailSubmit(onRequestEmailChange)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Current Email</label>
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">New Email</label>
                  <input
                    type="email"
                    placeholder="newemail@company.com"
                    {...emailReg('newEmail')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
                  />
                  {emailErrors.newEmail && <p className="text-xs text-red-500 mt-1">{emailErrors.newEmail.message}</p>}
                </div>

                <button type="submit" className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-2.5 rounded-xl text-sm transition">
                  Request Verification OTP
                </button>
              </form>
            ) : (
              <form onSubmit={otpSubmit(onVerifyEmailOtp)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Enter Verification OTP</label>
                  <input
                    type="text"
                    maxLength="6"
                    placeholder="000000"
                    {...otpReg('otp')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-center tracking-widest text-lg font-bold"
                  />
                  {otpErrors.otp && <p className="text-xs text-red-500 mt-1">{otpErrors.otp.message}</p>}
                </div>

                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowOtpField(false)} className="w-1/2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-sm transition">
                    Back
                  </button>
                  <button type="submit" className="w-1/2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-sm transition">
                    Verify & Update
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Change password settings */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4 h-fit">
        <h3 className="text-lg font-bold text-slate-800">Change Password</h3>

        {passwordMsg && (
          <div className={`p-3 text-sm rounded-xl border ${passwordMsg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
            {passwordMsg.text}
          </div>
        )}

        <form onSubmit={passSubmit(onChangePassword)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Current Password</label>
            <input
              type="password"
              placeholder="••••••••"
              {...passReg('oldPassword')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
            />
            {passErrors.oldPassword && <p className="text-xs text-red-500 mt-1">{passErrors.oldPassword.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">New Password</label>
            <input
              type="password"
              placeholder="••••••••"
              {...passReg('newPassword')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
            />
            {passErrors.newPassword && <p className="text-xs text-red-500 mt-1">{passErrors.newPassword.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Confirm New Password</label>
            <input
              type="password"
              placeholder="••••••••"
              {...passReg('confirmPassword')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
            />
            {passErrors.confirmPassword && <p className="text-xs text-red-500 mt-1">{passErrors.confirmPassword.message}</p>}
          </div>

          <button type="submit" className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-2.5 rounded-xl text-sm transition">
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
