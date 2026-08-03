import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  FiUsers,
  FiFolder,
  FiCalendar,
  FiSliders,
  FiPlus,
  FiCheck,
  FiX,
  FiTrash2,
  FiSearch,
  FiEdit,
  FiCheckCircle,
} from 'react-icons/fi';

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState('users');

  // Staff State
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState('Staff');
  const [newUserPassword, setNewUserPassword] = useState('Staff123!');

  // Category State
  const [categories, setCategories] = useState([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatCode, setNewCatCode] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Holiday State
  const [holidays, setHolidays] = useState([]);
  const [newHolidayTitle, setNewHolidayTitle] = useState('');
  const [newHolidayDate, setNewHolidayDate] = useState('');

  // Settings State
  const [settings, setSettings] = useState([]);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchUsers = async () => {
    try {
      const res = await api.get(`/admin/users?search=${userSearch}`);
      setUsers(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/admin/categories');
      setCategories(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchHolidays = async () => {
    try {
      const res = await api.get('/admin/holidays');
      setHolidays(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await api.get('/admin/settings');
      setSettings(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'categories') fetchCategories();
    if (activeTab === 'holidays') fetchHolidays();
    if (activeTab === 'settings') fetchSettings();
  }, [activeTab, userSearch]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', {
        name: newUserName,
        email: newUserEmail,
        role: newUserRole,
        password: newUserPassword,
      });
      setShowUserModal(false);
      setNewUserName('');
      setNewUserEmail('');
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create user.');
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await api.put(`/admin/users/${userId}/role`, { role });
      fetchUsers();
    } catch (err) {
      alert('Failed to update role.');
    }
  };

  const handleToggleVerify = async (userId) => {
    try {
      await api.put(`/admin/users/${userId}/toggle-verify`);
      fetchUsers();
    } catch (err) {
      alert('Failed to toggle verification.');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', {
        name: newCatName,
        code: newCatCode.toUpperCase().replace(/\s+/g, '_'),
        description: newCatDesc,
      });
      setNewCatName('');
      setNewCatCode('');
      setNewCatDesc('');
      fetchCategories();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create category.');
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('Delete category?')) return;
    try {
      await api.delete(`/admin/categories/${id}`);
      fetchCategories();
    } catch (err) {
      alert('Failed to delete category.');
    }
  };

  const handleCreateHoliday = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/holidays', {
        title: newHolidayTitle,
        holidayDate: newHolidayDate,
      });
      setNewHolidayTitle('');
      setNewHolidayDate('');
      fetchHolidays();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create holiday.');
    }
  };

  const handleDeleteHoliday = async (id) => {
    try {
      await api.delete(`/admin/holidays/${id}`);
      fetchHolidays();
    } catch (err) {
      alert('Failed to delete holiday.');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', { settings });
      setMsg('Settings updated successfully!');
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      alert('Failed to update settings.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Admin Management & Settings Portal</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage staff roles, dynamic categories, company holiday calendars, and system configuration parameters.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-700 gap-2">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition ${
            activeTab === 'users' ? 'border-primary text-primary dark:text-secondary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FiUsers /> Staff Management
        </button>
        <button
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition ${
            activeTab === 'categories' ? 'border-primary text-primary dark:text-secondary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FiFolder /> Dynamic Categories
        </button>
        <button
          onClick={() => setActiveTab('holidays')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition ${
            activeTab === 'holidays' ? 'border-primary text-primary dark:text-secondary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FiCalendar /> Holiday Calendar
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2 px-5 py-3 text-xs font-bold border-b-2 transition ${
            activeTab === 'settings' ? 'border-primary text-primary dark:text-secondary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <FiSliders /> System Settings
        </button>
      </div>

      {/* TAB 1: USERS CRUD */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative">
              <FiSearch className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search staff by name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-xs focus:outline-none dark:text-white"
              />
            </div>
            <button
              onClick={() => setShowUserModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white font-bold rounded-xl text-xs shadow-md"
            >
              <FiPlus /> Add Staff Member
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 font-bold text-slate-400 uppercase tracking-wider">
                  <th className="pb-3">Name & Email</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Wallet Balance</th>
                  <th className="pb-3">Verified</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                    <td className="py-3">
                      <p className="font-bold text-slate-800 dark:text-white">{u.name}</p>
                      <span className="text-slate-400">{u.email}</span>
                    </td>
                    <td className="py-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 rounded-lg text-xs font-semibold"
                      >
                        <option value="Staff">Staff</option>
                        <option value="Principal">Principal</option>
                        <option value="Finance Head">Finance Head</option>
                      </select>
                    </td>
                    <td className="py-3 font-bold text-emerald-600">${parseFloat(u.wallet?.balance || 0).toFixed(2)}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${u.isVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                        {u.isVerified ? 'Active' : 'Unverified'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => handleToggleVerify(u.id)}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-bold"
                      >
                        Toggle Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORY CRUD */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm">Add New Category</h3>
            <form onSubmit={handleCreateCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Name</label>
                <input
                  type="text"
                  placeholder="e.g. Software Subscriptions"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Code</label>
                <input
                  type="text"
                  placeholder="e.g. SOFTWARE_SUBSCRIPTIONS"
                  value={newCatCode}
                  onChange={(e) => setNewCatCode(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Brief description..."
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl"
                />
              </div>
              <button type="submit" className="w-full py-2.5 bg-primary text-white font-bold rounded-xl shadow-md">
                Add Category
              </button>
            </form>
          </div>

          <div className="md:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm mb-4">Active Expense Categories</h3>
            <div className="space-y-3">
              {categories.map((c) => (
                <div key={c.id} className="p-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-700 rounded-xl flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-white text-xs">{c.name}</span>
                    <span className="ml-2 text-[10px] font-semibold text-slate-400 bg-slate-200 dark:bg-slate-600 px-2 py-0.5 rounded">{c.code}</span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.description}</p>
                  </div>
                  <button onClick={() => handleDeleteCategory(c.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                    <FiTrash2 />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HOLIDAY CALENDAR */}
      {activeTab === 'holidays' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm">Add Company Holiday</h3>
            <form onSubmit={handleCreateHoliday} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Holiday Title</label>
                <input
                  type="text"
                  placeholder="e.g. Independence Day"
                  value={newHolidayTitle}
                  onChange={(e) => setNewHolidayTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Holiday Date</label>
                <input
                  type="date"
                  value={newHolidayDate}
                  onChange={(e) => setNewHolidayDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl"
                />
              </div>
              <button type="submit" className="w-full py-2.5 bg-primary text-white font-bold rounded-xl shadow-md">
                Add Holiday Date
              </button>
            </form>
          </div>

          <div className="md:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm mb-4">Company Holiday Calendar (Ignored during 4-day expiry)</h3>
            <div className="space-y-2">
              {holidays.map((h) => (
                <div key={h.id} className="p-3 bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-700 rounded-xl flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-white">{h.title}</span>
                    <span className="ml-3 font-semibold text-primary dark:text-secondary">{h.holidayDate}</span>
                  </div>
                  <button onClick={() => handleDeleteHoliday(h.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                    <FiTrash2 />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SYSTEM SETTINGS */}
      {activeTab === 'settings' && (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm max-w-2xl">
          <h3 className="font-bold text-slate-800 dark:text-white text-sm mb-4">System Parameters Configuration</h3>
          {msg && <p className="mb-4 text-xs font-bold text-emerald-600">{msg}</p>}
          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            {settings.map((s, idx) => (
              <div key={s.key}>
                <label className="block font-bold text-slate-700 dark:text-slate-200 uppercase mb-1">{s.key}</label>
                <input
                  type="text"
                  value={s.value}
                  onChange={(e) => {
                    const newSets = [...settings];
                    newSets[idx].value = e.target.value;
                    setSettings(newSets);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl font-bold"
                />
                <p className="text-[11px] text-slate-400 mt-1">{s.description}</p>
              </div>
            ))}
            <button type="submit" className="px-6 py-2.5 bg-primary text-white font-bold rounded-xl shadow-md">
              Save Configuration Settings
            </button>
          </form>
        </div>
      )}

      {/* CREATE STAFF MODAL */}
      {showUserModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4">Create Staff Member</h3>
            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Full Name</label>
                <input
                  type="text"
                  placeholder="John Doe"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Email Address</label>
                <input
                  type="email"
                  placeholder="john@pettycash.com"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Assign Role</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white"
                >
                  <option value="Staff">Staff</option>
                  <option value="Principal">Principal</option>
                  <option value="Finance Head">Finance Head</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-400 uppercase mb-1">Default Password</label>
                <input
                  type="text"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white"
                />
              </div>
              <div className="flex gap-2 justify-end pt-4">
                <button type="button" onClick={() => setShowUserModal(false)} className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold">
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSettings;
