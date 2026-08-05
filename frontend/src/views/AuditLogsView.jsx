
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  FiShield,
  FiSearch,
  FiFilter,
  FiClock,
  FiUser,
  FiChevronLeft,
  FiChevronRight,
  FiActivity,
} from 'react-icons/fi';

const AuditLogsView = () => {
  const [logsData, setLogsData] = useState({ logs: [], totalPages: 1, currentPage: 1, totalItems: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchAuditLogs = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams({
        search,
        role: roleFilter,
        page,
        limit: 15,
      }).toString();

      const res = await api.get(`/admin/audit-logs?${query}`);
      setLogsData(res.data.data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, [search, roleFilter, page]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Global Activity & Audit Trail</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Complete immutable record of all petty cash status transitions, system auto-expirations, and user actions.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 bg-primary-10 text-primary dark:text-secondary rounded-xl text-xs font-bold flex items-center gap-1.5">
            <FiShield /> Immutable Ledger Active
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <FiSearch className="absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search audit comments or status..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-xs focus:outline-none dark:text-white"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl text-xs focus:outline-none dark:text-white"
        >
          <option value="">All Performer Roles</option>
          <option value="Staff">Staff</option>
          <option value="Principal">Principal</option>
          <option value="Finance Head">Finance Head</option>
          <option value="SYSTEM">SYSTEM Auto-Expire</option>
        </select>
      </div>

      {/* TIMELINE LIST */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6">
        {loading ? (
          <p className="py-12 text-center text-slate-400 text-xs">Loading audit logs...</p>
        ) : logsData.logs.length === 0 ? (
          <p className="py-12 text-center text-slate-400 text-xs">No audit logs matching search criteria.</p>
        ) : (
          <div className="space-y-6 border-l-2 border-slate-200 dark:border-slate-700 ml-4 pl-6 relative">
            {logsData.logs.map((log) => (
              <div key={log.id} className="relative group">
                {/* Timeline node */}
                <span className="absolute -left-[31px] top-1.5 h-4 w-4 rounded-full bg-primary ring-4 ring-white dark:ring-slate-800 flex items-center justify-center text-white text-[8px]">
                  <FiActivity />
                </span>

                <div className="bg-slate-50 dark:bg-slate-700/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 transition">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                    <span className="font-bold text-slate-800 dark:text-white text-xs">
                      {log.fromStatus ? `${log.fromStatus} → ${log.toStatus}` : log.toStatus}
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <FiClock /> {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-300 mb-1">
                    <FiUser />
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{log.actor?.name || log.actionRole}</span>
                    <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200 uppercase">
                      {log.actionRole}
                    </span>
                    {log.ipAddress && (
                      <span className="text-[10px] text-slate-400">
                        • IP: {log.ipAddress}
                      </span>
                    )}
                  </div>

                  {log.comment && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700 italic">
                      "{log.comment}"
                    </p>
                  )}

                  {(log.oldValue || log.newValue) && (
                    <div className="mt-2 text-[11px] grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {log.oldValue && (
                        <div className="bg-red-50/60 dark:bg-red-950/20 p-2 rounded-lg border border-red-100 dark:border-red-900/30 text-red-800 dark:text-red-300">
                          <strong className="block text-[10px] uppercase font-bold text-red-600">Old Value:</strong>
                          <pre className="whitespace-pre-wrap font-mono text-[10px]">{JSON.stringify(log.oldValue, null, 2)}</pre>
                        </div>
                      )}
                      {log.newValue && (
                        <div className="bg-emerald-50/60 dark:bg-emerald-950/20 p-2 rounded-lg border border-emerald-100 dark:border-emerald-900/30 text-emerald-800 dark:text-emerald-300">
                          <strong className="block text-[10px] uppercase font-bold text-emerald-600">New Value:</strong>
                          <pre className="whitespace-pre-wrap font-mono text-[10px]">{JSON.stringify(log.newValue, null, 2)}</pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* PAGINATION FOOTER */}
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-700 pt-4 mt-6 text-xs text-slate-500 dark:text-slate-400">
          <span>Page {logsData.currentPage} of {logsData.totalPages} ({logsData.totalItems} entries)</span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-2 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <FiChevronLeft className="text-base" />
            </button>
            <button
              disabled={page >= logsData.totalPages}
              onClick={() => setPage(page + 1)}
              className="p-2 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <FiChevronRight className="text-base" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditLogsView;
