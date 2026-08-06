import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import {
  FiBell,
  FiX,
  FiCheckCircle,
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiInfo,
  FiTrash2,
} from 'react-icons/fi';

const NotificationCenter = ({ isOpen, onClose }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams({
        search,
        unreadOnly: unreadOnly ? 'true' : 'false',
        page,
        limit: 6,
      }).toString();

      const res = await api.get(`/notifications?${query}`);
      setNotifications(res.data.data.notifications);
      setUnreadCount(res.data.data.unreadCount);
      setTotalPages(res.data.data.totalPages);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, search, unreadOnly, page]);

  useEffect(() => {
    const handleNotifUpdate = () => {
      fetchNotifications();
    };
    window.addEventListener('notification-updated', handleNotifUpdate);
    return () => {
      window.removeEventListener('notification-updated', handleNotifUpdate);
    };
  }, []);

  const handleMarkRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      fetchNotifications();
      window.dispatchEvent(new Event('notification-updated'));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      fetchNotifications();
      window.dispatchEvent(new Event('notification-updated'));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      fetchNotifications();
      window.dispatchEvent(new Event('notification-updated'));
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={onClose}></div>

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Drawer Header */}
          <div className="p-6 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-primary-10 text-primary rounded-xl relative">
                <FiBell className="text-xl" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 text-white font-bold text-[10px] rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-base">Notification Center</h3>
                <p className="text-xs text-slate-400">{unreadCount} unread alerts</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 rounded-xl transition">
              <FiX className="text-xl" />
            </button>
          </div>

          {/* Controls Bar */}
          <div className="p-4 bg-white border-b border-slate-100 space-y-3">
            {/* Search Input */}
            <div className="relative">
              <FiSearch className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search alerts..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-primary"
              />
            </div>

            {/* Filter Toggles & Mark All Read */}
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setUnreadOnly(false); setPage(1); }}
                  className={`px-3 py-1 rounded-lg font-semibold transition ${!unreadOnly ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'}`}
                >
                  All
                </button>
                <button
                  onClick={() => { setUnreadOnly(true); setPage(1); }}
                  className={`px-3 py-1 rounded-lg font-semibold transition ${unreadOnly ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'}`}
                >
                  Unread ({unreadCount})
                </button>
              </div>

              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                >
                  <FiCheckCircle /> Mark all read
                </button>
              )}
            </div>
          </div>

          {/* Notifications List Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loading ? (
              <p className="text-center text-slate-400 text-xs py-8">Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <div className="text-center text-slate-400 text-xs py-12 flex flex-col items-center gap-2">
                <FiInfo className="text-2xl" />
                <span>No notifications found.</span>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition relative group ${
                    !item.isRead ? 'bg-primary-10/20 border-primary/20' : 'bg-slate-50/70 border-slate-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="font-bold text-slate-800 text-xs">{item.title}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <FiClock /> {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-1 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition"
                        title="Delete notification"
                      >
                        <FiTrash2 className="text-xs" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 mb-2">{item.message}</p>

                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="px-2 py-0.5 rounded font-bold uppercase bg-slate-200/60 text-slate-700 text-[9px]">
                      {item.type}
                    </span>
                    {!item.isRead && (
                      <button
                        onClick={() => handleMarkRead(item.id)}
                        className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                      >
                        <FiCheckCircle /> Mark as read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pagination Footer */}
          <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Page {page} of {totalPages}</span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-white disabled:opacity-50"
              >
                <FiChevronLeft className="text-base" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-white disabled:opacity-50"
              >
                <FiChevronRight className="text-base" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationCenter;
