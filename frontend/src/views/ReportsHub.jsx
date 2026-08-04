import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { selectCurrentToken } from '../store/slices/authSlice';
import api from '../services/api';
import { formatINR } from '../utils/currencyFormatter.js';
import {
  FiFileText,
  FiDownload,
  FiFilter,
  FiBarChart2,
  FiUsers,
  FiCalendar,
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
  FiArrowUp,
  FiArrowDown,
} from 'react-icons/fi';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
} from 'chart.js';
import { Pie, Line } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, Title);

const REPORTS_LIST = [
  { id: 'ledger', name: 'Ledger Report', icon: <FiFileText /> },
  { id: 'audit', name: 'Audit Report', icon: <FiFileText /> },
  { id: 'category', name: 'Category Breakdown', icon: <FiBarChart2 /> },
  { id: 'monthly', name: 'Monthly Trends', icon: <FiBarChart2 /> },
  { id: 'user', name: 'User Utilization', icon: <FiUsers /> },
];

const ReportsHub = () => {
  const token = useSelector(selectCurrentToken);
  const [selectedReport, setSelectedReport] = useState('ledger');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('All');
  
  // Data States
  const [ledgerData, setLedgerData] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [categoryData, setCategoryData] = useState(null);
  const [monthlyData, setMonthlyData] = useState(null);
  const [userData, setUserData] = useState(null);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Ledger Search / Sort / Pagination
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerSortBy, setLedgerSortBy] = useState('date');
  const [ledgerSortOrder, setLedgerSortOrder] = useState('desc');
  const [ledgerPage, setLedgerPage] = useState(1);

  // Audit Search / Pagination
  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);

  const fetchAllReports = async () => {
    try {
      setLoading(true);
      setError('');

      const query = new URLSearchParams({
        startDate,
        endDate,
        status,
      }).toString();

      const [ledgerRes, auditRes, categoryRes, monthlyRes, userRes] = await Promise.all([
        api.get(`/reports/ledger?${query}`),
        api.get(`/reports/audit?${query}`),
        api.get(`/reports/category?${query}`),
        api.get(`/reports/monthly?${query}`),
        api.get(`/reports/user?${query}`),
      ]);

      setLedgerData(ledgerRes.data.data);
      setAuditData(auditRes.data.data);
      setCategoryData(categoryRes.data.data);
      setMonthlyData(monthlyRes.data.data);
      setUserData(userRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllReports();
  }, []);

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setStatus('All');
    // We call fetchAllReports with empty values immediately
    const query = new URLSearchParams({
      startDate: '',
      endDate: '',
      status: 'All',
    }).toString();

    setLoading(true);
    setError('');
    Promise.all([
      api.get(`/reports/ledger?${query}`),
      api.get(`/reports/audit?${query}`),
      api.get(`/reports/category?${query}`),
      api.get(`/reports/monthly?${query}`),
      api.get(`/reports/user?${query}`),
    ]).then(([ledgerRes, auditRes, categoryRes, monthlyRes, userRes]) => {
      setLedgerData(ledgerRes.data.data);
      setAuditData(auditRes.data.data);
      setCategoryData(categoryRes.data.data);
      setMonthlyData(monthlyRes.data.data);
      setUserData(userRes.data.data);
    }).catch((err) => {
      setError(err.response?.data?.message || 'Failed to fetch reports.');
    }).finally(() => {
      setLoading(false);
    });
  };

  const handleExport = (format) => {
    const query = new URLSearchParams({
      startDate,
      endDate,
      status,
      format,
      token,
    }).toString();

    const exportUrl = `/api/reports/${selectedReport}/export?${query}`;
    window.open(exportUrl, '_blank');
  };

  // Local filtering & pagination for Ledger
  const filteredLedger = (ledgerData?.data || []).filter(item => {
    const term = ledgerSearch.toLowerCase();
    return (
      (item.description || '').toLowerCase().includes(term) ||
      (item.reference || '').toLowerCase().includes(term) ||
      (item.type || '').toLowerCase().includes(term) ||
      (item.createdBy || '').toLowerCase().includes(term)
    );
  });

  const sortedLedger = [...filteredLedger].sort((a, b) => {
    let valA = a[ledgerSortBy];
    let valB = b[ledgerSortBy];
    if (ledgerSortBy === 'date') {
      valA = new Date(a.date).getTime();
      valB = new Date(b.date).getTime();
    } else {
      valA = parseFloat(a[ledgerSortBy]) || a[ledgerSortBy];
      valB = parseFloat(b[ledgerSortBy]) || b[ledgerSortBy];
    }
    if (ledgerSortOrder === 'asc') {
      return valA > valB ? 1 : -1;
    } else {
      return valA < valB ? 1 : -1;
    }
  });

  const ledgerLimit = 8;
  const ledgerTotalPages = Math.ceil(sortedLedger.length / ledgerLimit) || 1;
  const paginatedLedger = sortedLedger.slice((ledgerPage - 1) * ledgerLimit, ledgerPage * ledgerLimit);

  // Local filtering & pagination for Audit
  const filteredAudit = (auditData?.data || []).filter(item => {
    const term = auditSearch.toLowerCase();
    return (
      (item.user || '').toLowerCase().includes(term) ||
      (item.role || '').toLowerCase().includes(term) ||
      (item.action || '').toLowerCase().includes(term) ||
      (item.previousValue || '').toLowerCase().includes(term) ||
      (item.newValue || '').toLowerCase().includes(term)
    );
  });

  const auditLimit = 8;
  const auditTotalPages = Math.ceil(filteredAudit.length / auditLimit) || 1;
  const paginatedAudit = filteredAudit.slice((auditPage - 1) * auditLimit, auditPage * auditLimit);

  // Chart configs
  const categoryChartData = {
    labels: categoryData?.data?.map(c => c.category) || [],
    datasets: [
      {
        data: categoryData?.data?.map(c => parseFloat(c.totalAmount)) || [],
        backgroundColor: ['#3338A0', '#FCC61D', '#4E53BD', '#FDD758', '#94A3B8', '#10B981', '#F43F5E'],
        borderWidth: 2,
        borderColor: '#ffffff',
      }
    ]
  };

  const monthlyChartData = {
    labels: monthlyData?.data?.map(m => m.month) || [],
    datasets: [
      {
        label: 'Money Spent (₹)',
        data: monthlyData?.data?.map(m => parseFloat(m.totalAmount)) || [],
        borderColor: '#3338A0',
        backgroundColor: 'rgba(51, 56, 160, 0.1)',
        borderWidth: 3,
        tension: 0.4,
        pointBackgroundColor: '#FCC61D',
        pointRadius: 6,
        fill: true,
      }
    ]
  };

  const userChartData = {
    labels: userData?.data?.map(u => u.userName) || [],
    datasets: [
      {
        data: userData?.data?.map(u => parseFloat(u.totalAmount)) || [],
        backgroundColor: ['#FCC61D', '#3338A0', '#F43F5E', '#10B981', '#4E53BD', '#94A3B8', '#FDD758'],
        borderWidth: 2,
        borderColor: '#ffffff',
      }
    ]
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context) => `Spent: ${formatINR(context.raw)}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#64748B', font: { size: 10 } },
      },
      y: {
        grid: { color: '#F1F5F9' },
        ticks: {
          color: '#64748B',
          font: { size: 10 },
          callback: (value) => formatINR(value),
        },
      },
    },
  };

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      tooltip: {
        callbacks: {
          label: (context) => {
            const val = context.raw;
            const total = context.dataset.data.reduce((sum, d) => sum + d, 0);
            const percent = total > 0 ? ((val / total) * 100).toFixed(2) : 0;
            return ` Spent: ${formatINR(val)} (${percent}%)`;
          },
        },
      },
    },
  };

  const toggleSort = (field) => {
    if (ledgerSortBy === field) {
      setLedgerSortOrder(ledgerSortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setLedgerSortBy(field);
      setLedgerSortOrder('asc');
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Reports & Analytics</h2>
          <p className="text-sm text-slate-500">Analyze organization ledger, audit trails, category distributions, monthly outflow, and staff usage.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleExport('pdf')}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs shadow-md transition"
          >
            <FiDownload /> Export PDF
          </button>
          <button
            onClick={() => handleExport('excel')}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition"
          >
            <FiDownload /> Export Excel
          </button>
        </div>
      </div>

      {/* FILTER SECTION */}
      <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm flex flex-wrap items-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <FiCalendar className="text-slate-400 text-sm" />
          <span className="font-semibold text-slate-500 uppercase">Start Date:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-primary text-slate-700 font-semibold"
          />
        </div>

        <div className="flex items-center gap-2">
          <FiCalendar className="text-slate-400 text-sm" />
          <span className="font-semibold text-slate-500 uppercase">End Date:</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-primary text-slate-700 font-semibold"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-500 uppercase">Request Status:</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-primary text-slate-700 font-semibold"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending Approval</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="flex gap-2 ml-auto">
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition"
          >
            Reset Filters
          </button>
          <button
            onClick={fetchAllReports}
            className="px-5 py-2 bg-primary text-white font-bold rounded-xl hover:bg-primary-dark transition shadow-md shadow-primary-10/40"
          >
            Apply Filters
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-2xl text-xs font-semibold">{error}</div>
      )}

      {/* REPORT TYPE TABS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {REPORTS_LIST.map((rt) => (
          <button
            key={rt.id}
            onClick={() => setSelectedReport(rt.id)}
            className={`p-3.5 rounded-2xl border text-left flex items-center gap-2.5 transition text-xs font-bold ${
              selectedReport === rt.id
                ? 'bg-primary text-white border-primary shadow-lg shadow-primary-10/40'
                : 'bg-white text-slate-700 border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span className="text-base">{rt.icon}</span>
            <span className="truncate">{rt.name}</span>
          </button>
        ))}
      </div>

      {/* REPORT CARD */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm font-semibold">Compiling Report Analytics...</div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6">
          
          {/* LEDGER REPORT */}
          {selectedReport === 'ledger' && ledgerData && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">{ledgerData.title}</h3>
                  <p className="text-xs text-slate-400">Total Transactions Count: {filteredLedger.length}</p>
                </div>
                <div className="flex items-center gap-2 relative">
                  <FiSearch className="absolute left-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search ledger..."
                    value={ledgerSearch}
                    onChange={(e) => { setLedgerSearch(e.target.value); setLedgerPage(1); }}
                    className="pl-9 pr-4 py-2 w-60 border border-slate-200 rounded-xl focus:outline-none focus:border-primary text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 font-bold text-slate-400 uppercase tracking-wider">
                      <th className="pb-3 cursor-pointer select-none" onClick={() => toggleSort('date')}>
                        Date {ledgerSortBy === 'date' && (ledgerSortOrder === 'asc' ? <FiArrowUp className="inline" /> : <FiArrowDown className="inline" />)}
                      </th>
                      <th className="pb-3">Type</th>
                      <th className="pb-3">Reference</th>
                      <th className="pb-3">Description</th>
                      <th className="pb-3">Credit</th>
                      <th className="pb-3">Debit</th>
                      <th className="pb-3">Balance</th>
                      <th className="pb-3">Created By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-700">
                    {paginatedLedger.length > 0 ? (
                      paginatedLedger.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition">
                          <td className="py-3 pr-4 text-slate-500">{new Date(row.date).toLocaleDateString()}</td>
                          <td className="py-3 pr-4">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              row.type === 'CREDIT' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                            }`}>
                              {row.type}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-semibold">{row.reference}</td>
                          <td className="py-3 pr-4">{row.description}</td>
                          <td className="py-3 pr-4 text-emerald-600 font-bold">{row.credit > 0 ? formatINR(row.credit) : '-'}</td>
                          <td className="py-3 pr-4 text-red-600 font-bold">{row.debit > 0 ? `-${formatINR(row.debit)}` : '-'}</td>
                          <td className="py-3 pr-4 font-bold">{formatINR(row.runningBalance)}</td>
                          <td className="py-3 pr-4">{row.createdBy}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="8" className="py-8 text-center text-slate-400">No matching ledger records found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {ledgerTotalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
                  <p>Showing page {ledgerPage} of {ledgerTotalPages} ({sortedLedger.length} entries)</p>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={ledgerPage <= 1}
                      onClick={() => setLedgerPage(ledgerPage - 1)}
                      className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition"
                    >
                      <FiChevronLeft />
                    </button>
                    <span className="font-semibold text-slate-700">{ledgerPage}</span>
                    <button
                      disabled={ledgerPage >= ledgerTotalPages}
                      onClick={() => setLedgerPage(ledgerPage + 1)}
                      className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition"
                    >
                      <FiChevronRight />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AUDIT REPORT */}
          {selectedReport === 'audit' && auditData && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">{auditData.title}</h3>
                  <p className="text-xs text-slate-400">Total Audit logs: {filteredAudit.length}</p>
                </div>
                <div className="flex items-center gap-2 relative">
                  <FiSearch className="absolute left-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search audit trail..."
                    value={auditSearch}
                    onChange={(e) => { setAuditSearch(e.target.value); setAuditPage(1); }}
                    className="pl-9 pr-4 py-2 w-60 border border-slate-200 rounded-xl focus:outline-none focus:border-primary text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 font-bold text-slate-400 uppercase tracking-wider">
                      <th className="pb-3">User</th>
                      <th className="pb-3">Role</th>
                      <th className="pb-3">Action</th>
                      <th className="pb-3">Module</th>
                      <th className="pb-3">Previous Value</th>
                      <th className="pb-3">New Value</th>
                      <th className="pb-3">Date & Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-700">
                    {paginatedAudit.length > 0 ? (
                      paginatedAudit.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 transition">
                          <td className="py-3 pr-4 font-semibold">{row.user}</td>
                          <td className="py-3 pr-4 text-slate-500">{row.role}</td>
                          <td className="py-3 pr-4 font-bold text-primary">{row.action}</td>
                          <td className="py-3 pr-4 text-slate-500">{row.module}</td>
                          <td className="py-3 pr-4 text-rose-600">{row.previousValue}</td>
                          <td className="py-3 pr-4 text-emerald-600">{row.newValue}</td>
                          <td className="py-3 pr-4 text-slate-400">{new Date(row.dateTime).toLocaleString()}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="py-8 text-center text-slate-400">No matching audit logs found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {auditTotalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
                  <p>Showing page {auditPage} of {auditTotalPages} ({filteredAudit.length} entries)</p>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={auditPage <= 1}
                      onClick={() => setAuditPage(auditPage - 1)}
                      className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition"
                    >
                      <FiChevronLeft />
                    </button>
                    <span className="font-semibold text-slate-700">{auditPage}</span>
                    <button
                      disabled={auditPage >= auditTotalPages}
                      onClick={() => setAuditPage(auditPage + 1)}
                      className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition"
                    >
                      <FiChevronRight />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CATEGORY BREAKDOWN */}
          {selectedReport === 'category' && categoryData && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-slate-100">
                <h3 className="text-lg font-bold text-slate-800">{categoryData.title}</h3>
                <p className="text-xs text-slate-400">Total Spent: {formatINR(categoryData.summary?.totalSpent || 0)}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="h-64 relative flex items-center justify-center">
                  {categoryData.data?.length > 0 ? (
                    <Pie data={categoryChartData} options={pieOptions} />
                  ) : (
                    <p className="text-xs text-slate-400">No data available for charts.</p>
                  )}
                </div>
                
                <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                  <h4 className="font-bold text-xs uppercase text-slate-400 mb-2">Breakdown Details</h4>
                  {categoryData.data?.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs p-2 border border-slate-50 rounded-xl">
                      <span className="font-semibold text-slate-700">{item.category}</span>
                      <div className="space-x-3">
                        <span className="font-bold text-slate-900">{formatINR(item.totalAmount)}</span>
                        <span className="text-slate-400">({item.percentage}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* MONTHLY OUTFLOW TRENDS */}
          {selectedReport === 'monthly' && monthlyData && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-slate-100">
                <h3 className="text-lg font-bold text-slate-800">{monthlyData.title}</h3>
                <p className="text-xs text-slate-400">Outflow trends over time</p>
              </div>

              <div className="h-72 w-full">
                {monthlyData.data?.length > 0 ? (
                  <Line data={monthlyChartData} options={lineOptions} />
                ) : (
                  <p className="text-xs text-slate-400 text-center py-12">No data available for trends.</p>
                )}
              </div>
            </div>
          )}

          {/* USER UTILIZATION */}
          {selectedReport === 'user' && userData && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-slate-100">
                <h3 className="text-lg font-bold text-slate-800">{userData.title}</h3>
                <p className="text-xs text-slate-400">Staff utilization distribution</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="h-64 relative flex items-center justify-center">
                  {userData.data?.length > 0 ? (
                    <Pie data={userChartData} options={pieOptions} />
                  ) : (
                    <p className="text-xs text-slate-400">No utilization data available.</p>
                  )}
                </div>

                <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                  <h4 className="font-bold text-xs uppercase text-slate-400 mb-2">Staff Distribution</h4>
                  {userData.data?.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs p-2 border border-slate-50 rounded-xl">
                      <span className="font-semibold text-slate-700">{item.userName}</span>
                      <div className="space-x-3">
                        <span className="font-bold text-slate-900">{formatINR(item.totalAmount)}</span>
                        <span className="text-slate-400">({item.percentage}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default ReportsHub;
