import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectCurrentUser } from '../store/slices/authSlice.js';
import api from '../services/api.js';
import DocumentViewerModal from '../components/DocumentViewerModal.jsx';
import { formatINR } from '../utils/currencyFormatter.js';
import { normalizeAttachments } from '../utils/attachmentNormalizer.js';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  FiAlertTriangle,
  FiPlus,
  FiSearch,
  FiFilter,
  FiFileText,
  FiImage,
  FiChevronLeft,
  FiChevronRight,
  FiArrowUpRight,
  FiArrowDownRight,
  FiFolder,
  FiTrendingUp,
  FiCreditCard,
  FiX,
  FiPaperclip,
} from 'react-icons/fi';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const CATEGORIES = [
  'Office Supplies',
  'Travel & Transport',
  'Meals & Food',
  'Maintenance',
  'Utilities',
  'Subscriptions',
  'Others',
];

const WalletDashboard = () => {
  const user = useSelector(selectCurrentUser);

  const [stats, setStats] = useState(null);
  const [expensesData, setExpensesData] = useState({ expenses: [], totalPages: 1, totalItems: 0, currentPage: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters, Search, Sort & Pagination states
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('expenseDate');
  const [order, setOrder] = useState('DESC');
  const [page, setPage] = useState(1);

  // Form states
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Office Supplies');
  const [expenseVendor, setExpenseVendor] = useState('');
  const [expenseDateInput, setExpenseDateInput] = useState(new Date().toISOString().split('T')[0]);
  const [attachments, setAttachments] = useState([]);
  const [formError, setFormError] = useState('');

  // Viewer Modal State
  const [previewDoc, setPreviewDoc] = useState(null);

  const handleFileChange = (e) => {
    setFormError('');
    const files = Array.from(e.target.files);
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    const newAttachments = [];
    for (const file of files) {
      if (!validTypes.includes(file.type)) {
        setFormError(`File type of "${file.name}" is not allowed. Only JPEG, PNG, WEBP, and PDF documents are allowed.`);
        return;
      }
      if (file.size > maxSize) {
        setFormError(`File "${file.name}" exceeds the 10MB limit.`);
        return;
      }
      newAttachments.push({
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      });
    }
    setAttachments((prev) => [...prev, ...newAttachments]);
  };

  const handleRemoveAttachment = (index) => {
    setAttachments((prev) => {
      const updated = [...prev];
      if (updated[index].previewUrl) {
        URL.revokeObjectURL(updated[index].previewUrl);
      }
      updated.splice(index, 1);
      return updated;
    });
  };

  const fetchStats = async () => {
    try {
      const res = await api.get('/expenses/stats');
      setStats(res.data.data);
    } catch (err) {
      console.error('Failed to load expense stats:', err);
    }
  };

  const fetchExpensesList = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams({
        search,
        category: categoryFilter,
        startDate,
        endDate,
        sortBy,
        order,
        page,
        limit: 8,
      }).toString();

      const res = await api.get(`/expenses?${query}`);
      setExpensesData(res.data.data);
    } catch (err) {
      console.error('Failed to fetch expenses list:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchExpensesList();
  }, [search, categoryFilter, startDate, endDate, sortBy, order, page]);

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!expenseTitle || !expenseAmount || !expenseVendor) {
      setFormError('Please fill out all required fields.');
      return;
    }

    const amt = parseFloat(expenseAmount);
    if (isNaN(amt) || amt <= 0) {
      setFormError('Expense amount must be a positive number.');
      return;
    }

    if (stats && amt > stats.walletBalance) {
      setFormError(`Insufficient wallet balance (${formatINR(stats.walletBalance)}). You cannot spend beyond your available funds.`);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('title', expenseTitle);
      formData.append('amount', expenseAmount);
      formData.append('category', expenseCategory);
      formData.append('vendor', expenseVendor);
      formData.append('expenseDate', expenseDateInput);

      attachments.forEach((att) => {
        formData.append('attachments', att.file);
      });

      await api.post('/expenses', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // Revoke preview URLs to avoid memory leaks
      attachments.forEach((att) => {
        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
      });

      setShowExpenseModal(false);
      setExpenseTitle('');
      setExpenseAmount('');
      setExpenseVendor('');
      setAttachments([]);

      fetchStats();
      fetchExpensesList();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to record expense entry.');
    }
  };

  const doughnutData = {
    labels: stats?.categoryChart?.map((c) => c.category) || ['No Data'],
    datasets: [
      {
        data: stats?.categoryChart?.map((c) => c.amount) || [1],
        backgroundColor: ['#3338A0', '#FCC61D', '#4E53BD', '#FDD758', '#94A3B8', '#10B981', '#F43F5E'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const barData = {
    labels: stats?.monthlyChart?.map((m) => m.month) || [],
    datasets: [
      {
        label: 'Spent Amount (₹)',
        data: stats?.monthlyChart?.map((m) => m.amount) || [],
        backgroundColor: '#3338A0',
        borderRadius: 8,
      },
    ],
  };

  return (
    <div className="space-y-8">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Wallet & Expense Ledger</h2>
          <p className="text-sm text-slate-500">Track user wallet balance, submit expense entries with receipts, and analyze spending patterns.</p>
        </div>
        {user?.role === 'Staff' && (
          <button
            onClick={() => setShowExpenseModal(true)}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg shadow-primary-10/40 transition text-sm"
          >
            <FiPlus className="text-lg" />
            <span>New Expense Entry</span>
          </button>
        )}
      </div>

      {/* 20% LOW BALANCE ALERT BANNER */}
      {stats?.isLowBalance && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-amber-500 text-white rounded-xl flex items-center justify-center font-bold text-xl shadow-md shrink-0">
              <FiAlertTriangle />
            </div>
            <div>
              <h4 className="font-bold text-sm">20% Low Wallet Balance Warning!</h4>
              <p className="text-xs text-amber-800">
                Your wallet balance ({formatINR(stats?.walletBalance)}) has fallen below 20% of your total credited funds ({formatINR(stats?.totalCredited)}). Please submit a new cash request to replenish.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Available Wallet Balance</p>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">{formatINR(stats?.walletBalance || 0)}</h3>
            <span className="text-[11px] font-semibold text-emerald-600 inline-flex items-center gap-1 mt-1">
              <FiArrowUpRight /> Ready for expenses
            </span>
          </div>
          <div className="h-12 w-12 bg-primary-10 text-primary rounded-2xl flex items-center justify-center text-2xl font-bold">
            <FiCreditCard />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Lifetime Credited</p>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">{formatINR(stats?.totalCredited || 0)}</h3>
            <span className="text-[11px] font-semibold text-slate-400 inline-flex items-center gap-1 mt-1">
              From approved cash cheques
            </span>
          </div>
          <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center text-2xl font-bold">
            <FiTrendingUp />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Expense Settled</p>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">{formatINR(stats?.totalSpent || 0)}</h3>
            <span className="text-[11px] font-semibold text-amber-600 inline-flex items-center gap-1 mt-1">
              <FiArrowDownRight /> Total receipts uploaded
            </span>
          </div>
          <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center text-2xl font-bold">
            <FiFolder />
          </div>
        </div>
      </div>

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center">
          <h3 className="text-base font-bold text-slate-800 mb-4 self-start">Expense Distribution by Category</h3>
          <div className="h-64 w-full flex items-center justify-center">
            <Doughnut
              data={doughnutData}
              options={{
                plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11, family: 'Inter' } } } },
                maintainAspectRatio: false,
              }}
            />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center">
          <h3 className="text-base font-bold text-slate-800 mb-4 self-start">Spend Breakdown Chart</h3>
          <div className="h-64 w-full flex items-center justify-center">
            <Bar
              data={barData}
              options={{
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } },
                maintainAspectRatio: false,
              }}
            />
          </div>
        </div>
      </div>

      {/* EXPENSE HISTORY SEARCH, FILTER & TABLE */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <h3 className="text-lg font-bold text-slate-800">Expense Entries Ledger & Documents</h3>

          {/* Search and Filters Bar */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <FiSearch className="absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search vendor or title..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-primary w-48 sm:w-64"
              />
            </div>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-primary"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Sort Order */}
            <select
              value={`${sortBy}-${order}`}
              onChange={(e) => {
                const [sb, ord] = e.target.value.split('-');
                setSortBy(sb);
                setOrder(ord);
              }}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-primary"
            >
              <option value="expenseDate-DESC">Newest Date</option>
              <option value="expenseDate-ASC">Oldest Date</option>
              <option value="amount-DESC">Highest Amount</option>
              <option value="amount-ASC">Lowest Amount</option>
            </select>
          </div>
        </div>

        {/* Expenses Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <th className="pb-3">Title & Vendor</th>
                <th className="pb-3">Category</th>
                <th className="pb-3">Date</th>
                <th className="pb-3">Amount</th>
                <th className="pb-3 text-right">Attachments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">Loading expenses...</td>
                </tr>
              ) : expensesData.expenses.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">No expense records found.</td>
                </tr>
              ) : (
                expensesData.expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-3.5 pr-2">
                      <p className="font-semibold text-slate-800">{exp.title}</p>
                      <span className="text-xs text-slate-400">Vendor: {exp.vendor}</span>
                    </td>
                    <td className="py-3.5">
                      <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3.5 text-xs text-slate-500">{exp.expenseDate}</td>
                    <td className="py-3.5 font-bold text-red-600">-{formatINR(exp.amount)}</td>
                    <td className="py-3.5 text-right space-x-2">
                      {exp.receiptUrl && (
                        <button
                          onClick={() => setPreviewDoc({ url: exp.receiptUrl, title: `Receipt: ${exp.title}` })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-10 text-primary hover:bg-primary hover:text-white text-xs font-semibold transition"
                        >
                          <FiImage /> Receipt
                        </button>
                      )}
                      {exp.invoiceUrl && (
                        <button
                          onClick={() => setPreviewDoc({ url: exp.invoiceUrl, title: `Invoice: ${exp.title}` })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-600 hover:text-white text-xs font-semibold transition"
                        >
                          <FiFileText /> Invoice
                        </button>
                      )}
                      {normalizeAttachments(exp.supportingDocs).map((docUrl, idx) => (
                        <button
                          key={idx}
                          onClick={() => setPreviewDoc({ url: docUrl, title: `Supporting Document ${idx + 1}` })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 text-xs font-semibold transition"
                        >
                          Doc #{idx + 1}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION CONTROLS */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <p>Showing page {expensesData.currentPage} of {expensesData.totalPages} ({expensesData.totalItems} entries)</p>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 transition"
            >
              <FiChevronLeft className="text-base" />
            </button>
            <span className="font-semibold text-slate-700">{page}</span>
            <button
              disabled={page >= expensesData.totalPages}
              onClick={() => setPage(page + 1)}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-50 transition"
            >
              <FiChevronRight className="text-base" />
            </button>
          </div>
        </div>
      </div>

      {/* NEW EXPENSE ENTRY MODAL WITH FILE UPLOADS */}
      {user?.role === 'Staff' && showExpenseModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-slate-800 mb-4">Record New Expense Entry</h3>
            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                <span>⚠️</span>
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleCreateExpense} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-500 uppercase mb-1">Expense Title</label>
                <input
                  type="text"
                  placeholder="e.g. Printer Cartridge Replacement"
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm font-bold text-red-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Category</label>
                  <select
                    value={expenseCategory}
                    onChange={(e) => setExpenseCategory(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Vendor / Merchant</label>
                  <input
                    type="text"
                    placeholder="e.g. Staples Office Depot"
                    value={expenseVendor}
                    onChange={(e) => setExpenseVendor(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Expense Date</label>
                  <input
                    type="date"
                    value={expenseDateInput}
                    onChange={(e) => setExpenseDateInput(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-primary text-sm"
                  />
                </div>
              </div>

              {/* File Attachment Pickers */}
              <div className="border-t border-slate-100 pt-3 space-y-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Attach Bills (PNG, JPG, PDF - Max 10MB)</label>
                  <div className="border-2 border-dashed border-slate-200 hover:border-primary rounded-2xl p-4 text-center cursor-pointer transition relative">
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleFileChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="text-slate-400 space-y-1">
                      <FiPaperclip className="mx-auto text-2xl" />
                      <p className="font-semibold text-xs text-slate-600">Choose Files or Drag & Drop</p>
                      <p className="text-[10px] text-slate-400">Multiple files supported</p>
                    </div>
                  </div>
                </div>

                {attachments.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    {attachments.map((att, idx) => (
                      <div key={idx} className="relative p-2 border border-slate-100 rounded-xl bg-slate-50/50 flex items-center gap-2 group">
                        {att.previewUrl ? (
                          <img
                            src={att.previewUrl}
                            alt={att.file.name}
                            className="h-10 w-10 object-cover rounded-lg bg-white shrink-0 border border-slate-200"
                          />
                        ) : (
                          <div className="h-10 w-10 bg-red-50 text-red-600 rounded-lg flex items-center justify-center text-lg shrink-0 border border-red-100">
                            <FiFileText />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-slate-700 text-[10px]">{att.file.name}</p>
                          <p className="text-[9px] text-slate-400">{(att.file.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(idx)}
                          className="h-5 w-5 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center hover:bg-rose-600 hover:text-white transition shadow-sm text-xs shrink-0"
                          title="Remove file"
                        >
                          <FiX />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="px-5 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-primary text-white font-semibold rounded-xl text-sm shadow-md"
                >
                  Submit & Deduct Wallet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DOCUMENT PREVIEW MODAL */}
      {previewDoc && (
        <DocumentViewerModal
          documentUrl={previewDoc.url}
          documentName={previewDoc.title}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};

export default WalletDashboard;
