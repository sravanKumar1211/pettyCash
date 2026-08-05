import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectCurrentUser, selectToken, logout } from '../store/slices/authSlice';
import { Navigate, Outlet, NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiHome, FiUser, FiLogOut, FiMenu, FiX, FiCreditCard, FiBarChart2, FiBell, FiSettings } from 'react-icons/fi';
import NotificationCenter from '../components/NotificationCenter';
import api from '../services/api';
import { connectSocket, disconnectSocket, getSocket } from '../services/socket';
import { formatINR } from '../utils/currencyFormatter';

// Standalone Isolated Sidebar Wallet Balance Component
const SidebarWalletWidget = () => {
  const user = useSelector(selectCurrentUser);
  const token = useSelector(selectToken);
  const [walletBalance, setWalletBalance] = useState(0);

  const fetchWalletBalance = async () => {
    if (!user) return;
    try {
      const res = await api.get('/users/wallet');
      setWalletBalance(res.data.data?.balance || 0);
    } catch (err) {
      console.error('Failed to fetch sidebar wallet balance:', err);
    }
  };

  useEffect(() => {
    if (!user) return;
    fetchWalletBalance();

    const socket = getSocket();
    const handleWalletUpdate = () => fetchWalletBalance();

    if (socket) {
      socket.on('wallet_updated', handleWalletUpdate);
      socket.on('notification', handleWalletUpdate);
    }
    window.addEventListener('wallet-updated', handleWalletUpdate);

    return () => {
      window.removeEventListener('wallet-updated', handleWalletUpdate);
      if (socket) {
        socket.off('wallet_updated', handleWalletUpdate);
        socket.off('notification', handleWalletUpdate);
      }
    };
  }, [user, token]);

  const isLowBalance = parseFloat(walletBalance || 0) <= 5000;

  return (
    <div className={`mb-3 p-3 rounded-xl border transition-all ${
      isLowBalance
        ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
        : 'bg-white/10 border-white/15 text-slate-200'
    }`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium text-slate-300">Current Wallet Balance</p>
        {isLowBalance && (
          <span className="text-[10px] font-bold text-amber-300 bg-amber-950/60 px-1.5 py-0.5 rounded animate-pulse">
            ⚠ Low Wallet
          </span>
        )}
      </div>
      <p className="text-base font-extrabold text-secondary mt-0.5">{formatINR(walletBalance || 0)}</p>
      {isLowBalance && (
        <p className="text-[10px] text-amber-200/80 mt-1">
          Threshold: <strong>₹5,000</strong>
        </p>
      )}
    </div>
  );
};

// Memoized Desktop Sidebar Component
const DesktopSidebar = React.memo(({ user, navItems, handleLogout }) => {
  return (
    <aside className="hidden md:flex flex-col w-64 bg-primary text-white p-6 shadow-xl relative z-10">
      <div className="flex items-center gap-3 mb-10">
        <div className="h-10 w-10 bg-secondary text-primary rounded-xl flex items-center justify-center font-bold text-xl shadow-md">
          P
        </div>
        <div>
          <h2 className="font-bold text-lg leading-tight">PettyCash</h2>
          <span className="text-xs text-primary-light font-medium tracking-wide">Enterprise Suite</span>
        </div>
      </div>

      <nav className="flex-1 space-y-2">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive
                  ? 'bg-secondary text-primary font-bold shadow-md shadow-secondary/20'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            {item.icon}
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto border-t border-white/10 pt-4">
        {/* ISOLATED WALLET WIDGET */}
        <SidebarWalletWidget />

        <div className="mb-4">
          <p className="text-sm font-semibold truncate">{user.name}</p>
          <span className="text-xs text-secondary font-medium uppercase tracking-wider">{user.role}</span>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-slate-200 hover:bg-red-500/20 hover:text-red-200 transition-all duration-200"
        >
          <FiLogOut className="text-xl" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
});

DesktopSidebar.displayName = 'DesktopSidebar';

const DashboardLayout = () => {
  const user = useSelector(selectCurrentUser);
  const token = useSelector(selectToken);
  const dispatch = useDispatch();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = async () => {
    if (!user) return;
    try {
      const res = await api.get('/notifications?unreadOnly=true&limit=1');
      setUnreadCount(res.data.data.unreadCount || 0);
    } catch (err) {
      console.error('Failed to load unread notifications count:', err);
    }
  };

  useEffect(() => {
    if (!user || !token) return;

    fetchUnreadCount();

    // Socket.IO Real-time Connection
    const socket = connectSocket(token);

    if (socket) {
      socket.on('notification', () => {
        fetchUnreadCount();
      });
    }

    return () => {
      if (socket) {
        socket.off('notification');
      }
    };
  }, [user, token]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      disconnectSocket();
      dispatch(logout());
    }
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: <FiHome className="text-xl" /> },
    { name: 'Wallet & Expenses', path: '/wallet-dashboard', icon: <FiCreditCard className="text-xl" /> },
    { name: 'Reports & Analytics', path: '/reports', icon: <FiBarChart2 className="text-xl" /> },
    ...(user.role === 'Principal'
      ? [
        { name: 'Admin & Settings', path: '/admin', icon: <FiSettings className="text-xl" /> },
      ]
      : []),
    { name: 'Profile & Settings', path: '/profile', icon: <FiUser className="text-xl" /> },
  ];

  return (
    <div className="min-h-screen bg-appBg flex flex-col md:flex-row transition-colors duration-200">
      {/* Sidebar - Desktop (Memoized) */}
      <DesktopSidebar user={user} navItems={navItems} handleLogout={handleLogout} walletBalance={walletBalance} />

      {/* Top navbar for Mobile */}
      <header className="flex md:hidden items-center justify-between bg-primary text-white p-4 shadow-md">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 bg-secondary text-primary rounded-lg flex items-center justify-center font-bold text-lg shadow-sm">
            P
          </div>
          <h2 className="font-bold text-base">PettyCash</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setNotificationsOpen(true)}
            className="p-2 text-white hover:text-secondary relative focus:outline-none"
          >
            <FiBell className="text-xl" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-3.5 w-3.5 bg-red-500 text-white font-bold text-[9px] rounded-full flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="text-white hover:text-secondary focus:outline-none"
          >
            {mobileOpen ? <FiX className="text-2xl" /> : <FiMenu className="text-2xl" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer menu */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <div className="md:hidden fixed inset-0 bg-black/50 z-40" onClick={() => setMobileOpen(false)}></div>
            <motion.div
              initial={{ opacity: 0, x: -100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -100 }}
              transition={{ duration: 0.3 }}
              className="md:hidden fixed inset-y-0 left-0 w-64 bg-primary text-white p-6 shadow-2xl z-50 flex flex-col"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 bg-secondary text-primary rounded-lg flex items-center justify-center font-bold text-lg shadow-sm">
                    P
                  </div>
                  <h2 className="font-bold text-base">PettyCash</h2>
                </div>
                <button onClick={() => setMobileOpen(false)} className="text-slate-200 hover:text-white">
                  <FiX className="text-2xl" />
                </button>
              </div>

              <nav className="space-y-2 flex-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                        isActive
                          ? 'bg-secondary text-primary font-bold shadow-md shadow-secondary/20'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    {item.icon}
                    <span>{item.name}</span>
                  </NavLink>
                ))}
              </nav>

              <div className="mt-auto border-t border-white/10 pt-4">
                {/* ISOLATED WALLET WIDGET MOBILE */}
                <SidebarWalletWidget />

                <div className="mb-4">
                  <p className="text-sm font-semibold truncate">{user.name}</p>
                  <span className="text-xs text-secondary font-medium uppercase tracking-wider">{user.role}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-slate-200 hover:bg-red-500/20 hover:text-red-200 transition-all duration-200"
                >
                  <FiLogOut className="text-xl" />
                  <span>Logout</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        {/* Header - Desktop only */}
        <header className="hidden md:flex items-center justify-between bg-white px-8 py-4 border-b border-slate-100 shadow-sm transition-colors duration-200">
          <div>
            <p className="text-sm font-semibold text-slate-700">Welcome, {user.name} ({user.role})</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <button
              onClick={() => setNotificationsOpen(true)}
              className="p-2.5 bg-slate-50 text-slate-700 rounded-xl transition relative border border-slate-200"
            >
              <FiBell className="text-lg" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white font-bold text-[10px] rounded-full flex items-center justify-center animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Socket.IO Connected
            </span>
          </div>
        </header>

        <div className="flex-1 p-6 md:p-8 overflow-y-auto">
          <Outlet />
        </div>
      </main>

      {/* Notification Drawer Component */}
      <NotificationCenter
        isOpen={notificationsOpen}
        onClose={() => { setNotificationsOpen(false); fetchUnreadCount(); }}
      />
    </div>
  );
};

export default DashboardLayout;
