import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  FiFileText,
  FiDownload,
  FiFilter,
  FiBarChart2,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiFolder,
  FiDollarSign,
  FiUsers,
} from 'react-icons/fi';

const REPORT_TYPES = [
  { id: 'wallet', name: 'Wallet Report', icon: <FiDollarSign /> },
  { id: 'expense', name: 'Expense Report', icon: <FiFolder /> },
  { id: 'ledger', name: 'Ledger Audit Report', icon: <FiFileText /> },
  { id: 'category', name: 'Category Breakdown Report', icon: <FiBarChart2 /> },
  { id: 'monthly', name: 'Monthly Trends Report', icon: <FiBarChart2 /> },
  { id: 'user', name: 'User Utilization Report', icon: <FiUsers /> },
  { id: 'approval', name: 'Approval Performance Report', icon: <FiCheckCircle /> },
  { id: 'rejected', name: 'Rejected Audit Report', icon: <FiXCircle /> },
  { id: 'pending', name: 'Pending Lifecycle Report', icon: <FiClock /> },
];

const ReportsHub = () => {
  const [selectedReport, setSelectedReport] = useState('wallet');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError('');
      const query = new URLSearchParams({
        startDate,
        endDate,
        category,
      }).toString();

      const res = await api.get(`/reports/${selectedReport}?${query}`);
      setReportData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [selectedReport]);

  const handleExport = (format) => {
    const query = new URLSearchParams({
      startDate,
      endDate,
      category,
      format,
    }).toString();

    const exportUrl = `${api.defaults.baseURL}/reports/${selectedReport}/export?${query}`;
    window.open(exportUrl, '_blank');
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Analytics & Reports Engine</h2>
          <p className="text-sm text-slate-500">Generate, analyze, and export comprehensive petty cash reports in PDF, Excel, or CSV formats.</p>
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
          <button
            onClick={() => handleExport('csv')}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow-md transition"
          >
            <FiDownload /> Export CSV
          </button>
        </div>
      </div>

      {/* REPORT TYPE TABS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {REPORT_TYPES.map((rt) => (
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

      {/* FILTERS BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center gap-4 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-400 uppercase">Start Date:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-400 uppercase">End Date:</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none"
          />
        </div>

        <button
          onClick={fetchReport}
          className="px-5 py-2 bg-primary text-white font-bold rounded-xl text-xs hover:bg-primary-dark transition shadow-sm ml-auto"
        >
          Apply Filters
        </button>
      </div>

      {/* REPORT METRICS & DATA TABLE */}
      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-xl text-xs font-semibold">{error}</div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm">Compiling Report Analytics...</div>
      ) : reportData ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-800">{reportData.title}</h3>
              <p className="text-xs text-slate-400">Real-time compilation cached via Redis</p>
            </div>
            {reportData.summary && (
              <div className="px-3 py-1.5 bg-slate-100 rounded-xl text-xs font-bold text-slate-700">
                Summary: {JSON.stringify(reportData.summary)}
              </div>
            )}
          </div>

          {/* Table Rendering */}
          <div className="overflow-x-auto">
            {reportData.data && reportData.data.length > 0 ? (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 font-bold text-slate-400 uppercase tracking-wider">
                    {Object.keys(reportData.data[0]).map((col) => (
                      <th key={col} className="pb-3 pr-4">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {reportData.data.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition">
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="py-3 pr-4 text-slate-700">
                          {val !== null && val !== undefined ? (typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val)) : '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="py-8 text-center text-slate-400 text-xs">No records available for the selected filters.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ReportsHub;
