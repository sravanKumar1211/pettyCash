import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectCurrentUser } from '../store/slices/authSlice.js';
import { setWalletData } from '../store/slices/walletSlice.js';
import api from '../services/api.js';
import Drawer from '../components/Drawer.jsx';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { formatINR } from '../utils/currencyFormatter.js';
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
import {
  FiPlus,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiFolder,
  FiTrendingUp,
  FiLayers,
  FiHelpCircle,
  FiList,
  FiFileText,
  FiEdit2,
  FiCheck,
  FiX,
  FiLock,
  FiCreditCard,
} from 'react-icons/fi';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const createRequestSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
  amount: z.coerce.number().positive('Amount must be positive'),
  category: z.string().min(1, 'Category is required'),
  priority: z.enum(['Low', 'Medium', 'High']).optional().default('Medium'),
  attachmentUrl: z.string().optional(),
});

const issueChequeSchema = z.object({
  chequeNumber: z.string().min(1, 'Cheque number is required'),
  bankName: z.string().min(2, 'Bank name is required'),
  amount: z.coerce.number().positive('Amount must be positive'),
  issueDate: z.string().optional(),
  remarks: z.string().optional(),
});

const Dashboard = () => {
  const user = useSelector(selectCurrentUser);
  const dispatch = useDispatch();

  const [stats, setStats] = useState(null);
  const [requests, setRequests] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showChequeModal, setShowChequeModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);

  // Dedicated Review/Edit Modals
  const [showPrincipalEditModal, setShowPrincipalEditModal] = useState(false);
  const [showPrincipalApproveDrawer, setShowPrincipalApproveDrawer] = useState(false);
  const [showPrincipalRejectDrawer, setShowPrincipalRejectDrawer] = useState(false);
  const [principalApproveNote, setPrincipalApproveNote] = useState('');
  const [principalRejectNote, setPrincipalRejectNote] = useState('');
  const [principalApproveAmount, setPrincipalApproveAmount] = useState('');
  const [showFinanceEditModal, setShowFinanceEditModal] = useState(false);
  const [showFinanceApproveModal, setShowFinanceApproveModal] = useState(false);
  const [showFinanceRejectDrawer, setShowFinanceRejectDrawer] = useState(false);
  const [financeRejectComment, setFinanceRejectComment] = useState('');
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [totalSpent, setTotalSpent] = useState(0);
  const [threshold, setThreshold] = useState(5000);

  const notifyStateChange = () => {
    window.dispatchEvent(new Event('wallet-updated'));
    window.dispatchEvent(new Event('notification-updated'));
  };

  const [selectedRequest, setSelectedRequest] = useState(null);

  // Edit form states
  const [principalEditForm, setPrincipalEditForm] = useState({
    title: '',
    description: '',
    requestedAmount: '',
    priority: 'Medium',
    comment: '',
  });

  const [financeEditForm, setFinanceEditForm] = useState({
    approvedAmount: '',
    comment: '',
  });

  const [financeApproveForm, setFinanceApproveForm] = useState({
    approvedAmount: '',
    comment: '',
  });

  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');

  // RHF Submit forms
  const { register: requestReg, handleSubmit: requestSubmit, formState: { errors: requestErrors }, reset: requestReset } = useForm({
    resolver: zodResolver(createRequestSchema),
  });

  const { register: chequeReg, handleSubmit: chequeSubmit, formState: { errors: chequeErrors }, reset: chequeReset } = useForm({
    resolver: zodResolver(issueChequeSchema),
  });

  const getDynamicCurrentMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const lastDayNum = new Date(year, now.getMonth() + 1, 0).getDate();
    return {
      startDate: `${year}-${month}-01`,
      endDate: `${year}-${month}-${String(lastDayNum).padStart(2, '0')}`,
    };
  };

  const initialMonthRange = getDynamicCurrentMonth();
  const [fromDate, setFromDate] = useState(initialMonthRange.startDate);
  const [toDate, setToDate] = useState(initialMonthRange.endDate);

  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [requests, fromDate, toDate]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const queryStr = user?.role === 'Staff' ? `?startDate=${fromDate}&endDate=${toDate}` : '';
      const calls = [
        api.get(`/dashboard/stats${queryStr}`),
        api.get('/requests'),
        api.get('/users/wallet'),
        api.get('/users/wallet/ledger'),
      ];
      if (user?.role === 'Staff') {
        calls.push(api.get(`/expenses/stats${queryStr}`));
      }
      const results = await Promise.all(calls);
      setStats(results[0].data.data);
      setRequests(results[1].data.data);
      setWallet(results[2].data.data);
      setLedger(results[3].data.data);
      dispatch(setWalletData({ wallet: results[2].data.data, ledger: results[3].data.data }));
      if (user?.role === 'Staff' && results[4]) {
        setTotalSpent(results[4].data.data.totalSpent || 0);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchThreshold = async () => {
    try {
      if (user.role === 'Principal' || user.role === 'Finance Head') {
        const res = await api.get('/admin/settings');
        const thresholdSetting = res.data.data?.find((s) => s.key === 'LOW_BALANCE_THRESHOLD_AMOUNT');
        if (thresholdSetting && !isNaN(parseFloat(thresholdSetting.value))) {
          setThreshold(parseFloat(thresholdSetting.value));
        }
      } else {
        const res = await api.get('/expenses/stats');
        if (res.data.data?.lowBalanceThresholdAmount) {
          setThreshold(res.data.data.lowBalanceThresholdAmount);
        }
      }
    } catch (err) {
      console.error('Failed to fetch threshold:', err);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchThreshold();
    const handleWalletUpdate = () => {
      fetchDashboardData();
      fetchThreshold();
    };
    window.addEventListener('wallet-updated', handleWalletUpdate);
    window.addEventListener('notification-updated', handleWalletUpdate);
    return () => {
      window.removeEventListener('wallet-updated', handleWalletUpdate);
      window.removeEventListener('notification-updated', handleWalletUpdate);
    };
  }, [user, fromDate, toDate]);

  const openDetailModal = async (r) => {
    try {
      const res = await api.get(`/requests/${r.id}`);
      setSelectedRequest(res.data.data);
      setReviewComment('');
      setReviewError('');
      setShowDetailsDrawer(true);
    } catch (err) {
      alert('Failed to load request details.');
    }
  };

  const openPrincipalEditModal = (r) => {
    setSelectedRequest(r);
    setPrincipalEditForm({
      title: r.title,
      description: r.description,
      requestedAmount: r.principalRecommendedAmount != null ? r.principalRecommendedAmount : r.requestedAmount,
      priority: r.priority || 'Medium',
      comment: r.principalComment || '',
    });
    setReviewError('');
    setShowPrincipalEditModal(true);
  };

  const openFinanceEditModal = (r) => {
    setSelectedRequest(r);
    setFinanceEditForm({
      approvedAmount: r.approvedAmount || r.principalRecommendedAmount || r.requestedAmount,
      comment: r.financeComment || '',
    });
    setReviewError('');
    setShowFinanceEditModal(true);
  };

  const openFinanceApproveModal = (r) => {
    setSelectedRequest(r);
    setFinanceApproveForm({
      approvedAmount: r.approvedAmount || r.principalRecommendedAmount || r.requestedAmount,
      comment: r.financeComment || '',
    });
    setReviewError('');
    setShowFinanceApproveModal(true);
  };

  const openChequeModal = (r) => {
    setSelectedRequest(r);
    chequeReset({
      chequeNumber: `CHQ-${Math.floor(100000 + Math.random() * 900000)}`,
      bankName: 'HDFC Bank',
      amount: r.approvedAmount || r.requestedAmount,
      issueDate: new Date().toISOString().split('T')[0],
      remarks: 'Issued upon Finance approval',
    });
    setShowChequeModal(true);
  };

  const handleCreateRequest = async (data) => {
    try {
      await api.post('/requests', data);
      setShowRequestModal(false);
      requestReset();
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit request.');
    }
  };

  // Requirement 2: Principal Edit Submit (Remains Pending Principal Approval, DOES NOT APPROVE)
  const handlePrincipalEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setReviewError('');
      await api.post(`/requests/${selectedRequest.id}/principal-edit`, principalEditForm);
      setShowPrincipalEditModal(false);
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to update request.');
    }
  };

  // Principal Approve / Reject Actions
  const handlePrincipalAction = async (requestId, actionType, comment = '') => {
    try {
      setReviewError('');
      let status = actionType === 'APPROVE' ? 'APPROVED_PRINCIPAL' : 'REJECTED_PRINCIPAL';
      if (actionType === 'REJECT' && !comment.trim()) {
        const c = prompt('Please enter remarks for rejection:');
        if (!c || !c.trim()) {
          alert('Remarks are required for rejection.');
          return;
        }
        comment = c;
      }
      await api.post(`/requests/${requestId}/principal-review`, {
        status,
        comment,
      });
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed.');
    }
  };

  const openPrincipalApproveDrawer = (r) => {
    setSelectedRequest(r);
    setPrincipalApproveAmount(r.principalRecommendedAmount != null ? r.principalRecommendedAmount : r.requestedAmount);
    setPrincipalApproveNote('');
    setReviewError('');
    setShowPrincipalApproveDrawer(true);
  };

  const openPrincipalRejectDrawer = (r) => {
    setSelectedRequest(r);
    setPrincipalRejectNote('');
    setReviewError('');
    setShowPrincipalRejectDrawer(true);
  };

  const handlePrincipalApproveSubmit = async (e) => {
    e.preventDefault();
    if (!principalApproveNote.trim()) {
      setReviewError('Approval Note is required.');
      return;
    }
    if (!principalApproveAmount || isNaN(parseFloat(principalApproveAmount)) || parseFloat(principalApproveAmount) <= 0) {
      setReviewError('Recommended amount must be a positive number.');
      return;
    }
    try {
      setReviewError('');
      await api.post(`/requests/${selectedRequest.id}/principal-review`, {
        status: 'APPROVED_PRINCIPAL',
        approvedAmount: parseFloat(principalApproveAmount),
        comment: principalApproveNote,
      });
      setShowPrincipalApproveDrawer(false);
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Approval failed.');
    }
  };

  const handlePrincipalRejectSubmit = async (e) => {
    e.preventDefault();
    if (!principalRejectNote.trim()) {
      setReviewError('Rejection Note is required.');
      return;
    }
    try {
      setReviewError('');
      await api.post(`/requests/${selectedRequest.id}/principal-review`, {
        status: 'REJECTED_PRINCIPAL',
        comment: principalRejectNote,
      });
      setShowPrincipalRejectDrawer(false);
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Rejection failed.');
    }
  };

  // Finance Edit Submit
  const handleFinanceEditSubmit = async (e) => {
    e.preventDefault();
    try {
      setReviewError('');
      await api.post(`/requests/${selectedRequest.id}/finance-edit`, financeEditForm);
      setShowFinanceEditModal(false);
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to update approved amount.');
    }
  };

  // Finance Approve Action (Full or Partial)
  const handleFinanceApproveSubmit = async (e) => {
    e.preventDefault();
    try {
      setReviewError('');
      const reqAmt = parseFloat(selectedRequest.requestedAmount);
      const appAmt = parseFloat(financeApproveForm.approvedAmount);

      if (isNaN(appAmt) || appAmt <= 0) {
        setReviewError('Approved amount must be positive.');
        return;
      }
      if (appAmt > reqAmt) {
        setReviewError('Approved amount cannot exceed requested amount.');
        return;
      }

      const status = appAmt < reqAmt ? 'PARTIAL_APPROVED_FINANCE' : 'APPROVED_FINANCE';

      await api.post(`/requests/${selectedRequest.id}/finance-review`, {
        status,
        approvedAmount: appAmt,
        comment: financeApproveForm.comment,
      });

      setShowFinanceApproveModal(false);
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Finance approval failed.');
    }
  };

  // Finance Reject Drawer Actions
  const openFinanceRejectDrawer = (r) => {
    setSelectedRequest(r);
    setFinanceRejectComment('');
    setReviewError('');
    setShowFinanceRejectDrawer(true);
  };

  const handleFinanceRejectSubmit = async (e) => {
    e.preventDefault();
    if (!financeRejectComment.trim()) {
      setReviewError('Remarks are mandatory when rejecting.');
      return;
    }
    try {
      setReviewError('');
      await api.post(`/requests/${selectedRequest.id}/finance-review`, {
        status: 'REJECTED_FINANCE',
        comment: financeRejectComment,
      });
      setShowFinanceRejectDrawer(false);
      setSelectedRequest(null);
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Rejection failed.');
    }
  };

  // Issue Cheque & Automatic Wallet Credit
  const handleIssueChequeSubmit = async (data) => {
    try {
      await api.post(`/requests/${selectedRequest.id}/issue-cheque`, data);
      setShowChequeModal(false);
      setSelectedRequest(null);
      chequeReset();
      fetchDashboardData();
      notifyStateChange();
    } catch (err) {
      alert(err.response?.data?.message || 'Cheque issuance failed.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="h-10 w-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium">Loading Petty Cash Workflow...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 text-red-700 rounded-2xl flex flex-col items-center justify-center gap-3">
        <p className="font-semibold">{error}</p>
        <button onClick={fetchDashboardData} className="px-4 py-2 bg-red-600 text-white rounded-xl text-sm font-semibold hover:bg-red-700 transition">
          Retry Connection
        </button>
      </div>
    );
  }

  const recordsPerPage = 3;
  const totalPages = Math.ceil(requests.length / recordsPerPage);
  const startIndex = (currentPage - 1) * recordsPerPage;
  const currentRequests = requests.slice(startIndex, startIndex + recordsPerPage);

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">Hello, {user.name}</h2>
          {/* <p className="text-sm text-slate-500 dark:text-slate-400">Lifecycle: Staff → Principal → Finance → Cheque → Wallet → Expense</p> */}
        </div>
        <div className="flex flex-wrap gap-3">
          {user.role === 'Staff' && (
            <button
              onClick={() => setShowRequestModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg shadow-primary-10/40 transition text-sm hover:scale-[1.02] active:scale-95"
            >
              <FiPlus className="text-lg" />
              <span>Request Cash</span>
            </button>
          )}
          {/* <button
            onClick={() => setShowLedgerModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition text-sm hover:scale-[1.02] active:scale-95"
          >
            <FiList className="text-lg" />
            <span>Wallet Ledger ({formatINR(wallet?.balance || 0)})</span>
          </button> */}
        </div>
      </div>

      {/* LOW WALLET BALANCE ALERT BANNER (DASHBOARD) */}
      {wallet?.balance != null && parseFloat(wallet.balance) <= threshold && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-amber-800 dark:text-amber-300 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-amber-500/20 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 font-bold text-lg">
              ⚠
            </div>
            <div>
              <h4 className="font-extrabold text-sm">Low Wallet Balance Alert</h4>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                Current Balance: <strong>{formatINR(wallet.balance)}</strong> | Threshold: <strong>{formatINR(threshold)}</strong>
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 bg-amber-500 text-white font-bold rounded-xl text-xs shadow-sm self-start sm:self-auto">
            Low Balance Warning
          </span>
        </div>
      )}

      {/* METRICS CARDS & DATE FILTER (STAFF) */}
      {user.role === 'Staff' && (
        <div className="space-y-4">
          {/* STAFF DASHBOARD DATE RANGE FILTER */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Dashboard Date Range:</span>
              <span className="text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded font-medium">Default: Current Month</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-500">From:</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-8 px-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold focus:outline-none focus:border-primary dark:text-white transition"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-500">To:</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-8 px-3 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-xs font-semibold focus:outline-none focus:border-primary dark:text-white transition"
                />
              </div>

              <button
                onClick={() => {
                  const m = getDynamicCurrentMonth();
                  setFromDate(m.startDate);
                  setToDate(m.endDate);
                }}
                className="h-8 px-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-lg text-xs transition"
              >
                Current Month
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center text-xl font-bold">
                <FiCreditCard />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Wallet Balance</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(wallet?.balance || 0)}</h3>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center text-xl font-bold">
                <FiFolder />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Requests</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(stats?.totalRequested || 0)}</h3>
                <span className="text-[10px] text-slate-400 font-medium">{stats?.totalRequestsCount || 0} Request Entries</span>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center text-xl font-bold">
                <FiTrendingUp />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Spent</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(stats?.totalSpent || totalSpent || 0)}</h3>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
              <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl font-bold">
                <FiCheckCircle />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Approved Amount</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(stats?.totalPaid || 0)}</h3>
              </div>
            </div>
          </div>
        </div>
      )}

      {user.role === 'Principal' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiClock />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Principal Action</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{stats?.pendingRequestsCount || 0}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiCheckCircle />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Approved Requests</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{stats?.approvedRequestsCount || 0}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-red-50 text-red-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiXCircle />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rejected Requests</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{stats?.rejectedRequestsCount || 0}</h3>
            </div>
          </div>
        </div>
      )}

      {/* REQUIREMENT 4: Finance Head Cards (Cash Pool card removed completely) */}
      {user.role === 'Finance Head' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiLayers />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Finance Action</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(stats?.pendingDisbursements || 0)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiTrendingUp />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Cheques Issued / Disbursed</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(stats?.totalDisbursed || 0)}</h3>
            </div>
          </div>
        </div>
      )}

      {/* REQUESTS WORKFLOW TABLE & CHART */}
      <div className="w-full">
        <div className="w-full bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 overflow-hidden">
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-4">Petty Cash Requests Workflow</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <th className="pb-3 w-[30%]">Title & Staff</th>
                  <th className="pb-3 w-[15%]">Requested</th>
                  <th className="pb-3 w-[15%]">Approved</th>
                  <th className="pb-3 w-[20%]">Status</th>
                  <th className="pb-3 w-[20%] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700 text-sm">
                {currentRequests.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-slate-400">
                      No request records found.
                    </td>
                  </tr>
                ) : (
                  currentRequests.map((r) => {
                    const isPrincipalActionable = user.role === 'Principal' && (r.status === 'SUBMITTED' || r.status === 'EXPIRED_RETURNED' || r.status === 'CLARIFICATION_REQUESTED');
                    const isFinanceActionable = user.role === 'Finance Head' && (r.status === 'APPROVED_PRINCIPAL' || r.status === 'PARTIAL_APPROVED_PRINCIPAL');
                    const isChequeActionable = user.role === 'Principal' && (r.status === 'APPROVED_FINANCE' || r.status === 'PARTIAL_APPROVED_FINANCE');
                    const isFinalized = ['REJECTED_PRINCIPAL', 'REJECTED_FINANCE', 'CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED'].includes(r.status);

                    return (
                      <tr
                        key={r.id}
                        onClick={() => openDetailModal(r)}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-700/50 transition cursor-pointer"
                      >
                        <td className="py-4 pr-2">
                          <p className="font-semibold text-slate-800 dark:text-white">{r.title}</p>
                          <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                            <span>By {r.requester?.name || 'Staff'}</span>
                            {r.priority && (
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${r.priority === 'High' ? 'bg-red-100 text-red-700' : r.priority === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                                }`}>
                                {r.priority}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 font-medium text-slate-700 dark:text-slate-200">{formatINR(r.requestedAmount)}</td>
                        <td className="py-4 font-semibold text-emerald-600">
                          {['CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED', 'APPROVED_FINANCE', 'PARTIAL_APPROVED_FINANCE'].includes(r.status) && r.approvedAmount != null
                            ? formatINR(r.approvedAmount)
                            : '—'}
                        </td>
                        <td className="py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${r.status === 'SUBMITTED'
                              ? 'bg-amber-50 text-amber-700 border border-amber-100'
                              : r.status.includes('APPROVED_PRINCIPAL')
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : r.status.includes('APPROVED_FINANCE')
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                                  : r.status === 'CHEQUE_ISSUED'
                                    ? 'bg-purple-50 text-purple-700 border border-purple-100'
                                    : r.status === 'WALLET_CREDITED'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                                      : r.status === 'EXPENSE_SETTLED'
                                        ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                        : r.status === 'CLARIFICATION_REQUESTED'
                                          ? 'bg-orange-50 text-orange-700 border border-orange-100 animate-pulse'
                                          : r.status === 'EXPIRED_RETURNED'
                                            ? 'bg-rose-50 text-rose-700 border border-rose-100'
                                            : 'bg-red-50 text-red-700 border border-red-100'
                              }`}
                          >
                            {r.status === 'CLARIFICATION_REQUESTED' && <FiHelpCircle />}
                            {r.status === 'EXPIRED_RETURNED' ? 'Returned to Principal (Expired)' : r.status === 'SUBMITTED' ? 'Pending Principal Approval' : r.status}
                          </span>
                        </td>

                        <td className="py-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {/* Dedicated Principal Action Buttons */}
                            {isPrincipalActionable && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); openPrincipalApproveDrawer(r); }}
                                  className="w-8 h-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                                  title="Approve"
                                >
                                  <FiCheck className="text-base stroke-[3]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); openPrincipalEditModal(r); }}
                                  className="w-8 h-8 bg-amber-500 hover:bg-amber-600 text-white rounded-lg inline-flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                                  title="Edit"
                                >
                                  <FiEdit2 className="text-sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); openPrincipalRejectDrawer(r); }}
                                  className="w-8 h-8 bg-rose-600 hover:bg-rose-700 text-white rounded-lg inline-flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                                  title="Reject"
                                >
                                  <FiX className="text-base stroke-[3]" />
                                </button>
                              </>
                            )}

                            {/* Dedicated Finance Action Buttons */}
                            {isFinanceActionable && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); openFinanceApproveModal(r); }}
                                  className="w-8 h-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                                  title="Approve"
                                >
                                  <FiCheck className="text-base stroke-[3]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); openFinanceEditModal(r); }}
                                  className="w-8 h-8 bg-amber-500 hover:bg-amber-600 text-white rounded-lg inline-flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                                  title="Edit"
                                >
                                  <FiEdit2 className="text-sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); openFinanceRejectDrawer(r); }}
                                  className="w-8 h-8 bg-rose-600 hover:bg-rose-700 text-white rounded-lg inline-flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                                  title="Reject"
                                >
                                  <FiX className="text-base stroke-[3]" />
                                </button>
                              </>
                            )}

                            {/* Dedicated Cheque Issuance Button */}
                            {isChequeActionable && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openChequeModal(r); }}
                                className="px-3 h-8 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                                title="Issue Cheque and Credit Wallet"
                              >
                                <FiCreditCard className="text-xs" />
                                <span>Issue Cheque</span>
                              </button>
                            )}

                            {/* Processed Lock Indicator */}
                            {isFinalized && !isChequeActionable && (
                              <span className="text-[11px] text-slate-400 font-semibold inline-flex items-center gap-1 px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-md">
                                <FiLock className="text-xs" /> Processed
                              </span>
                            )}

                            {/* Details Link */}
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openDetailModal(r); }}
                              className="text-xs font-bold text-primary dark:text-secondary hover:underline px-2 py-1"
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-wrap justify-center items-center gap-1.5 mt-6 pt-4 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-200 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Previous
              </button>
              
              {Array.from({ length: totalPages }, (_, idx) => {
                const pageNumber = idx + 1;
                const isActive = currentPage === pageNumber;
                return (
                  <button
                    key={pageNumber}
                    type="button"
                    onClick={() => setCurrentPage(pageNumber)}
                    className={`w-9 h-9 text-xs font-bold rounded-xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-primary text-white shadow-sm font-extrabold'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    {pageNumber}
                  </button>
                );
              })}
              
              <button
                type="button"
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-200 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>

      </div>

      {/* PRINCIPAL EDIT DRAWER */}
      <Drawer
        isOpen={Boolean(showPrincipalEditModal && selectedRequest)}
        onClose={() => setShowPrincipalEditModal(false)}
        title="Principal Edit Request"
      >
        {selectedRequest && (
          <>
            <p className="text-xs text-slate-400 mb-4">Editing request by Staff ({selectedRequest.requester?.name}) - Request remains in Pending Principal Approval.</p>

            {reviewError && <p className="text-xs text-red-500 mb-3 bg-red-50 p-2 rounded-lg">{reviewError}</p>}

            <form onSubmit={handlePrincipalEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Purpose / Title</label>
                <input
                  type="text"
                  value={principalEditForm.title}
                  onChange={(e) => setPrincipalEditForm({ ...principalEditForm, title: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Description</label>
                <textarea
                  rows="3"
                  value={principalEditForm.description}
                  onChange={(e) => setPrincipalEditForm({ ...principalEditForm, description: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                  required
                ></textarea>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-700/60 rounded-xl text-xs space-y-1 border border-slate-100 dark:border-slate-600 mb-2">
                <p><strong className="text-slate-500 dark:text-slate-400 uppercase">Original Requested Amount:</strong> <span className="font-bold text-slate-800 dark:text-white">{formatINR(selectedRequest.requestedAmount)}</span> (Read-Only)</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Principal Recommended Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={principalEditForm.requestedAmount}
                    onChange={(e) => setPrincipalEditForm({ ...principalEditForm, requestedAmount: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm font-bold text-amber-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Priority</label>
                  <select
                    value={principalEditForm.priority}
                    onChange={(e) => setPrincipalEditForm({ ...principalEditForm, priority: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Principal Remarks</label>
                <input
                  type="text"
                  placeholder="Reason for modifications..."
                  value={principalEditForm.comment}
                  onChange={(e) => setPrincipalEditForm({ ...principalEditForm, comment: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button type="button" onClick={() => setShowPrincipalEditModal(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-semibold">
                  Save Changes
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* PRINCIPAL APPROVE DRAWER */}
      <Drawer
        isOpen={Boolean(showPrincipalApproveDrawer && selectedRequest)}
        onClose={() => setShowPrincipalApproveDrawer(false)}
        title="Approve Request"
      >
        {selectedRequest && (
          <>
            <div className="text-xs text-slate-400 mb-4 space-y-1">
              <p>Requested by: <strong className="text-slate-600 dark:text-slate-300">{selectedRequest.requester?.name}</strong></p>
              <p>Status: <strong className="text-slate-600 dark:text-slate-300">Pending Principal Approval</strong></p>
            </div>

            {reviewError && <p className="text-xs text-red-500 mb-3 bg-red-50 p-2 rounded-lg">{reviewError}</p>}

            <form onSubmit={handlePrincipalApproveSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Purpose / Title</label>
                <input
                  type="text"
                  value={selectedRequest.title}
                  readOnly
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 text-sm cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Description</label>
                <textarea
                  rows="3"
                  value={selectedRequest.description || ''}
                  readOnly
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 text-sm cursor-not-allowed"
                ></textarea>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-700/60 rounded-xl text-xs space-y-1 border border-slate-100 dark:border-slate-600 mb-2">
                <p><strong className="text-slate-500 dark:text-slate-400 uppercase">Original Requested Amount:</strong> <span className="font-bold text-slate-800 dark:text-white">{formatINR(selectedRequest.requestedAmount)}</span></p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Principal Recommended Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={principalApproveAmount}
                    onChange={(e) => setPrincipalApproveAmount(e.target.value)}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm font-bold text-amber-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Priority (Read-Only)</label>
                  <input
                    type="text"
                    value={selectedRequest.priority || 'Medium'}
                    readOnly
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 text-sm cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Principal Approval Remarks (Required)</label>
                <textarea
                  rows="3"
                  value={principalApproveNote}
                  onChange={(e) => setPrincipalApproveNote(e.target.value)}
                  placeholder="Enter approval remarks..."
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                  required
                ></textarea>
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button type="button" onClick={() => setShowPrincipalApproveDrawer(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold">
                  Approve Request
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* PRINCIPAL REJECT DRAWER */}
      <Drawer
        isOpen={Boolean(showPrincipalRejectDrawer && selectedRequest)}
        onClose={() => setShowPrincipalRejectDrawer(false)}
        title="Reject Request"
      >
        {selectedRequest && (
          <>
            <div className="text-xs text-slate-400 mb-4 space-y-1">
              <p>Requested by: <strong className="text-slate-600 dark:text-slate-300">{selectedRequest.requester?.name}</strong></p>
              <p>Status: <strong className="text-slate-600 dark:text-slate-300">Pending Principal Approval</strong></p>
            </div>

            {reviewError && <p className="text-xs text-red-500 mb-3 bg-red-50 p-2 rounded-lg">{reviewError}</p>}

            <form onSubmit={handlePrincipalRejectSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Purpose / Title</label>
                <input
                  type="text"
                  value={selectedRequest.title}
                  readOnly
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 text-sm cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Description</label>
                <textarea
                  rows="3"
                  value={selectedRequest.description || ''}
                  readOnly
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 text-sm cursor-not-allowed"
                ></textarea>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-700/60 rounded-xl text-xs space-y-1 border border-slate-100 dark:border-slate-600 mb-2">
                <p><strong className="text-slate-500 dark:text-slate-400 uppercase">Original Requested Amount:</strong> <span className="font-bold text-slate-800 dark:text-white">{formatINR(selectedRequest.requestedAmount)}</span></p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Priority (Read-Only)</label>
                <input
                  type="text"
                  value={selectedRequest.priority || 'Medium'}
                  readOnly
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-700/50 dark:border-slate-600 dark:text-slate-300 text-sm cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Principal Rejection Remarks (Required)</label>
                <textarea
                  rows="3"
                  value={principalRejectNote}
                  onChange={(e) => setPrincipalRejectNote(e.target.value)}
                  placeholder="Enter rejection reason..."
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                  required
                ></textarea>
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button type="button" onClick={() => setShowPrincipalRejectDrawer(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold">
                  Reject Request
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* FINANCE EDIT DRAWER */}
      <Drawer
        isOpen={Boolean(showFinanceEditModal && selectedRequest)}
        onClose={() => setShowFinanceEditModal(false)}
        title="Finance Edit Approved Amount"
      >
        {selectedRequest && (
          <>
            <p className="text-xs text-slate-400 mb-4">Finance can edit approval amount and remarks only.</p>

            {reviewError && <p className="text-xs text-red-500 mb-3 bg-red-50 p-2 rounded-lg">{reviewError}</p>}

            <form onSubmit={handleFinanceEditSubmit} className="space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-700/60 rounded-xl text-xs space-y-1.5 border border-slate-100 dark:border-slate-600">
                <p><strong className="text-slate-500 dark:text-slate-400 uppercase">Purpose:</strong> {selectedRequest.title}</p>
                <p><strong className="text-slate-500 dark:text-slate-400 uppercase">Description:</strong> {selectedRequest.description}</p>
                <p><strong className="text-slate-500 dark:text-slate-400 uppercase">Original Requested Amount:</strong> {formatINR(selectedRequest.requestedAmount)}</p>
                {selectedRequest.principalRecommendedAmount != null && (
                  <p><strong className="text-amber-600 dark:text-amber-400 uppercase">Principal Recommended Amount:</strong> {formatINR(selectedRequest.principalRecommendedAmount)}</p>
                )}
                {selectedRequest.approvedAmount != null && (
                  <p><strong className="text-emerald-600 dark:text-emerald-400 uppercase">Current Approved Amount:</strong> {formatINR(selectedRequest.approvedAmount)}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Approved Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={financeEditForm.approvedAmount}
                  onChange={(e) => setFinanceEditForm({ ...financeEditForm, approvedAmount: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm font-bold text-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Finance Note / Remarks</label>
                <input
                  type="text"
                  placeholder="Reason for modifying amount..."
                  value={financeEditForm.comment}
                  onChange={(e) => setFinanceEditForm({ ...financeEditForm, comment: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button type="button" onClick={() => setShowFinanceEditModal(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-semibold">
                  Save Changes
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* FINANCE APPROVAL DRAWER */}
      <Drawer
        isOpen={Boolean(showFinanceApproveModal && selectedRequest)}
        onClose={() => setShowFinanceApproveModal(false)}
        title="Finance Approval"
      >
        {selectedRequest && (
          <>
            <p className="text-xs text-slate-400 mb-4">Request: {selectedRequest.title}</p>

            {reviewError && <p className="text-xs text-red-500 mb-3 bg-red-50 p-2 rounded-lg">{reviewError}</p>}

            <form onSubmit={handleFinanceApproveSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-xl text-xs">
                <div>
                  <span className="text-slate-400 font-semibold uppercase">Requested Amount</span>
                  <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">{formatINR(selectedRequest.requestedAmount)}</p>
                </div>
                {selectedRequest.principalRecommendedAmount != null ? (
                  <div>
                    <span className="text-amber-600 dark:text-amber-400 font-semibold uppercase">Principal Rec.</span>
                    <p className="text-sm font-bold text-amber-700 dark:text-amber-300 mt-0.5">{formatINR(selectedRequest.principalRecommendedAmount)}</p>
                  </div>
                ) : (
                  <div>
                    <span className="text-slate-400 font-semibold uppercase">Difference</span>
                    <p className="text-sm font-bold text-rose-600 mt-0.5">
                      {formatINR(Math.max(0, parseFloat(selectedRequest.requestedAmount) - (parseFloat(financeApproveForm.approvedAmount) || 0)))}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Approved Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={financeApproveForm.approvedAmount}
                  onChange={(e) => setFinanceApproveForm({ ...financeApproveForm, approvedAmount: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm font-bold text-emerald-600"
                  required
                />
                <p className="text-[11px] text-slate-400 mt-1">Set amount equal to requested for Full Approval, or lower for Partial Approval.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Finance Remarks</label>
                <input
                  type="text"
                  placeholder="Optional approval remarks..."
                  value={financeApproveForm.comment}
                  onChange={(e) => setFinanceApproveForm({ ...financeApproveForm, comment: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button type="button" onClick={() => setShowFinanceApproveModal(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold">
                  Confirm Approval
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* FINANCE REJECT DRAWER */}
      <Drawer
        isOpen={Boolean(showFinanceRejectDrawer && selectedRequest)}
        onClose={() => setShowFinanceRejectDrawer(false)}
        title="Finance Rejection Remarks"
      >
        {selectedRequest && (
          <>
            <p className="text-xs text-slate-400 mb-4">Request: {selectedRequest.title}</p>
            {reviewError && <p className="text-xs text-red-500 mb-3 bg-red-50 p-2 rounded-lg">{reviewError}</p>}
            <form onSubmit={handleFinanceRejectSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Remarks / Reason for Rejection</label>
                <textarea
                  rows="3"
                  value={financeRejectComment}
                  onChange={(e) => setFinanceRejectComment(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                  required
                  placeholder="Mandatory remarks explaining the rejection..."
                />
              </div>

              <div className="flex gap-3 justify-end pt-3">
                <button type="button" onClick={() => setShowFinanceRejectDrawer(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold">
                  Confirm Reject
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* CHEQUE ISSUANCE DRAWER */}
      <Drawer
        isOpen={Boolean(showChequeModal && selectedRequest)}
        onClose={() => setShowChequeModal(false)}
        title="Issue Cheque"
      >
        {selectedRequest && (
          <>
            <p className="text-xs text-slate-400 mb-4">Request: {selectedRequest.title}</p>
            <form onSubmit={chequeSubmit(handleIssueChequeSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Cheque Number</label>
                <input
                  type="text"
                  placeholder="CHQ-998822"
                  {...chequeReg('chequeNumber')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
                {chequeErrors.chequeNumber && <p className="text-xs text-red-500 mt-1">{chequeErrors.chequeNumber.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Bank Name</label>
                <input
                  type="text"
                  placeholder="State Bank of India"
                  {...chequeReg('bankName')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
                {chequeErrors.bankName && <p className="text-xs text-red-500 mt-1">{chequeErrors.bankName.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Cheque Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  defaultValue={selectedRequest.approvedAmount || selectedRequest.requestedAmount}
                  {...chequeReg('amount')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm font-bold text-emerald-600"
                />
                {chequeErrors.amount && <p className="text-xs text-red-500 mt-1">{chequeErrors.amount.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Remarks</label>
                <input
                  type="text"
                  placeholder="Cheque issuance remarks..."
                  {...chequeReg('remarks')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
              </div>

              <div className="flex gap-3 justify-end pt-4">
                <button type="button" onClick={() => setShowChequeModal(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold">
                  Issue Cheque & Credit Wallet
                </button>
              </div>
            </form>
          </>
        )}
      </Drawer>

      {/* REQUEST CREATION DRAWER */}
      <Drawer
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        title="Request Petty Cash"
      >
        <form onSubmit={requestSubmit(handleCreateRequest)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Title / Purpose</label>
            <input
              type="text"
              placeholder="e.g. Office Supplies & Printing"
              {...requestReg('title')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary text-sm"
            />
            {requestErrors.title && <p className="text-xs text-red-500 mt-1">{requestErrors.title.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Requested Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                {...requestReg('amount')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary text-sm"
              />
              {requestErrors.amount && <p className="text-xs text-red-500 mt-1">{requestErrors.amount.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Priority</label>
              <select
                {...requestReg('priority')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary text-sm"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Category</label>
            <select
              {...requestReg('category')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary text-sm"
            >
              <option value="">Select Category</option>
              <option value="Office Supplies">Office Supplies</option>
              <option value="Travel & Transport">Travel & Transport</option>
              <option value="Meals & Food">Meals & Food</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Utilities">Utilities</option>
              <option value="Others">Others</option>
            </select>
            {requestErrors.category && <p className="text-xs text-red-500 mt-1">{requestErrors.category.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Description / Purpose</label>
            <textarea
              rows="3"
              placeholder="Provide detailed justification..."
              {...requestReg('description')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary text-sm"
            ></textarea>
            {requestErrors.description && <p className="text-xs text-red-500 mt-1">{requestErrors.description.message}</p>}
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button
              type="button"
              onClick={() => setShowRequestModal(false)}
              className="px-5 py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 bg-primary text-white font-semibold rounded-xl text-sm"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Drawer>

      {/* REQUEST DETAILS DRAWER */}
      <Drawer
        isOpen={Boolean(showDetailsDrawer && selectedRequest)}
        onClose={() => { setShowDetailsDrawer(false); setSelectedRequest(null); }}
        title={selectedRequest?.title || 'Request Details'}
      >
        {selectedRequest && (() => {
          // Precompute variables
          const pInfo = (() => {
            const isApproved = ['APPROVED_PRINCIPAL', 'PARTIAL_APPROVED_PRINCIPAL', 'APPROVED_FINANCE', 'PARTIAL_APPROVED_FINANCE', 'REJECTED_FINANCE', 'CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED'].includes(selectedRequest.status);
            const isRejected = selectedRequest.status === 'REJECTED_PRINCIPAL';
            
            let statusLabel = 'Pending';
            if (isApproved) statusLabel = 'Approved';
            if (isRejected) statusLabel = 'Rejected';

            const hasEdited = selectedRequest.principalRecommendedAmount != null;
            
            const editLog = selectedRequest.auditLogs?.find(
              (log) => log.actionRole === 'Principal' && 
                       ['SUBMITTED', 'EXPIRED_RETURNED', 'CLARIFICATION_REQUESTED'].includes(log.fromStatus) && 
                       log.fromStatus === log.toStatus
            );

            let editNote = '';
            let reviewNote = '';

            if (isApproved || isRejected) {
              reviewNote = selectedRequest.principalComment || '';
              editNote = editLog?.comment || '';
            } else {
              editNote = selectedRequest.principalComment || editLog?.comment || '';
            }

            return {
              statusLabel,
              hasEdited,
              editNote,
              reviewNote,
              actionDate: selectedRequest.principalActionDate ? new Date(selectedRequest.principalActionDate).toLocaleString() : null,
            };
          })();

          const fInfo = (() => {
            const hasReachedFinance = ['APPROVED_PRINCIPAL', 'PARTIAL_APPROVED_PRINCIPAL', 'APPROVED_FINANCE', 'PARTIAL_APPROVED_FINANCE', 'REJECTED_FINANCE', 'CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED'].includes(selectedRequest.status);
            
            if (!hasReachedFinance) return null;

            const isApproved = ['APPROVED_FINANCE', 'PARTIAL_APPROVED_FINANCE', 'CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED'].includes(selectedRequest.status);
            const isRejected = selectedRequest.status === 'REJECTED_FINANCE';

            let statusLabel = 'Pending';
            if (isApproved) statusLabel = 'Approved';
            if (isRejected) statusLabel = 'Rejected';

            const editLog = selectedRequest.auditLogs?.find(
              (log) => log.actionRole === 'Finance Head' && log.fromStatus === log.toStatus
            );
            const hasEdited = editLog != null;

            let editNote = '';
            let reviewNote = '';

            if (isApproved || isRejected) {
              reviewNote = selectedRequest.financeComment || '';
              editNote = editLog?.comment || '';
            } else {
              editNote = selectedRequest.financeComment || editLog?.comment || '';
            }

            return {
              statusLabel,
              hasEdited,
              editNote,
              reviewNote,
              approvedAmount: selectedRequest.approvedAmount,
              actionDate: selectedRequest.financeActionDate ? new Date(selectedRequest.financeActionDate).toLocaleString() : null,
            };
          })();

          const cInfo = selectedRequest.cheque ? (() => {
            const chequeLog = selectedRequest.auditLogs?.find(
              (log) => log.toStatus === 'CHEQUE_ISSUED'
            );
            return {
              status: selectedRequest.cheque.status,
              chequeNumber: selectedRequest.cheque.chequeNumber,
              issuedBy: chequeLog?.actor?.name || selectedRequest.principal?.name || 'Principal',
              issuedDate: selectedRequest.cheque.issueDate ? new Date(selectedRequest.cheque.issueDate).toLocaleString() : null,
              amount: selectedRequest.cheque.amount,
            };
          })() : null;

          return (
            <>
              <div className="space-y-4">
                {/* SECTION 1: REQUEST INFORMATION */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                  <h4 className="font-bold text-slate-800 dark:text-white uppercase tracking-wider text-xs border-b pb-2 mb-3 border-slate-100 dark:border-slate-700">
                    Request Information
                  </h4>
                  <div className="overflow-x-auto overflow-y-auto max-h-64 rounded-xl border border-slate-100 dark:border-slate-700">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500 uppercase text-[10px] font-bold">
                        <tr>
                          <th className="p-2.5">Field</th>
                          <th className="p-2.5">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700 font-medium">
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Request ID</td>
                          <td className="p-2.5 font-mono text-slate-800 dark:text-white">{selectedRequest.id}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Staff Name</td>
                          <td className="p-2.5 font-semibold text-slate-800 dark:text-white">{selectedRequest.requester?.name || 'Staff'}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Purpose</td>
                          <td className="p-2.5 font-semibold text-slate-800 dark:text-white">{selectedRequest.title}</td>
                        </tr>
                        {selectedRequest.description && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Description</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{selectedRequest.description}</td>
                          </tr>
                        )}
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Original Requested Amount</td>
                          <td className="p-2.5 font-bold text-slate-800 dark:text-white">{formatINR(selectedRequest.requestedAmount)}</td>
                        </tr>
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Priority</td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              selectedRequest.priority === 'High' ? 'bg-red-100 text-red-700' : selectedRequest.priority === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {selectedRequest.priority || 'Medium'}
                            </span>
                          </td>
                        </tr>
                        {selectedRequest.category && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Category</td>
                            <td className="p-2.5 font-semibold text-slate-800 dark:text-white">{selectedRequest.category}</td>
                          </tr>
                        )}
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Request Date</td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-300">{new Date(selectedRequest.createdAt).toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* SECTION 2: PRINCIPAL INFORMATION */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                  <h4 className="font-bold text-slate-800 dark:text-white uppercase tracking-wider text-xs border-b pb-2 mb-3 border-slate-100 dark:border-slate-700">
                    Principal Information
                  </h4>
                  <div className="overflow-x-auto overflow-y-auto max-h-64 rounded-xl border border-slate-100 dark:border-slate-700">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500 uppercase text-[10px] font-bold">
                        <tr>
                          <th className="p-2.5">Field</th>
                          <th className="p-2.5">Details / Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700 font-medium">
                        <tr>
                          <td className="p-2.5 text-slate-400 font-semibold">Principal Status</td>
                          <td className="p-2.5">
                            <span className={`font-semibold ${
                              pInfo.statusLabel === 'Approved' ? 'text-emerald-600 dark:text-emerald-400' :
                              pInfo.statusLabel === 'Rejected' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-500'
                            }`}>
                              {pInfo.statusLabel}
                            </span>
                          </td>
                        </tr>
                        {pInfo.actionDate && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Principal Action Date</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300">{pInfo.actionDate}</td>
                          </tr>
                        )}
                        {pInfo.hasEdited && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Principal Recommended Amount</td>
                            <td className="p-2.5 font-bold text-amber-600">{formatINR(selectedRequest.principalRecommendedAmount)}</td>
                          </tr>
                        )}
                        {pInfo.hasEdited && pInfo.editNote && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Principal Edit Note</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{pInfo.editNote}</td>
                          </tr>
                        )}
                        {pInfo.statusLabel === 'Approved' && pInfo.reviewNote && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Principal Approval Note</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{pInfo.reviewNote}</td>
                          </tr>
                        )}
                        {pInfo.statusLabel === 'Rejected' && pInfo.reviewNote && (
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Principal Rejection Note</td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{pInfo.reviewNote}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* SECTION 3: FINANCE INFORMATION */}
                {fInfo && (
                  <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <h4 className="font-bold text-slate-800 dark:text-white uppercase tracking-wider text-xs border-b pb-2 mb-3 border-slate-100 dark:border-slate-700">
                      Finance Information
                    </h4>
                    <div className="overflow-x-auto overflow-y-auto max-h-64 rounded-xl border border-slate-100 dark:border-slate-700">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500 uppercase text-[10px] font-bold">
                          <tr>
                            <th className="p-2.5">Field</th>
                            <th className="p-2.5">Details / Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700 font-medium">
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Finance Status</td>
                            <td className="p-2.5">
                              <span className={`font-semibold ${
                                fInfo.statusLabel === 'Approved' ? 'text-emerald-600 dark:text-emerald-400' :
                                fInfo.statusLabel === 'Rejected' ? 'text-rose-600 dark:text-rose-400' : 'text-amber-500'
                              }`}>
                                {fInfo.statusLabel}
                              </span>
                            </td>
                          </tr>
                          {fInfo.actionDate && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Finance Action Date</td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300">{fInfo.actionDate}</td>
                            </tr>
                          )}
                          {(fInfo.statusLabel === 'Approved' || (fInfo.statusLabel === 'Pending' && fInfo.hasEdited)) && fInfo.approvedAmount != null && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Finance Approved Amount</td>
                              <td className="p-2.5 font-bold text-emerald-600">{formatINR(fInfo.approvedAmount)}</td>
                            </tr>
                          )}
                          {fInfo.hasEdited && fInfo.editNote && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Finance Edit Note</td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{fInfo.editNote}</td>
                            </tr>
                          )}
                          {fInfo.statusLabel === 'Approved' && fInfo.reviewNote && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Finance Approval Note</td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{fInfo.reviewNote}</td>
                            </tr>
                          )}
                          {fInfo.statusLabel === 'Rejected' && fInfo.reviewNote && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Finance Rejection Note</td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{fInfo.reviewNote}</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* SECTION 4: CHEQUE INFORMATION */}
                {cInfo && (
                  <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <h4 className="font-bold text-slate-800 dark:text-white uppercase tracking-wider text-xs border-b pb-2 mb-3 border-slate-100 dark:border-slate-700">
                      Cheque Information
                    </h4>
                    <div className="overflow-x-auto overflow-y-auto max-h-64 rounded-xl border border-slate-100 dark:border-slate-700">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500 uppercase text-[10px] font-bold">
                          <tr>
                            <th className="p-2.5">Field</th>
                            <th className="p-2.5">Details / Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700 font-medium">
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Cheque Status</td>
                            <td className="p-2.5 font-bold text-purple-600">{cInfo.status}</td>
                          </tr>
                          {cInfo.chequeNumber && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Cheque Number</td>
                              <td className="p-2.5 font-mono text-slate-800 dark:text-white">{cInfo.chequeNumber}</td>
                            </tr>
                          )}
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Issued By</td>
                            <td className="p-2.5 font-semibold text-slate-800 dark:text-white">{cInfo.issuedBy}</td>
                          </tr>
                          {cInfo.issuedDate && (
                            <tr>
                              <td className="p-2.5 text-slate-400 font-semibold">Issued Date</td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300">{cInfo.issuedDate}</td>
                            </tr>
                          )}
                          <tr>
                            <td className="p-2.5 text-slate-400 font-semibold">Amount Issued</td>
                            <td className="p-2.5 font-bold text-slate-800 dark:text-white">{formatINR(cInfo.amount)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* SECTION 5: STATUS & AUDIT HISTORY */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                  <h4 className="font-bold text-slate-800 dark:text-white uppercase tracking-wider text-xs border-b pb-2 mb-3 border-slate-100 dark:border-slate-700">
                    Status & Audit History
                  </h4>
                  <div className="overflow-x-auto overflow-y-auto max-h-64 rounded-xl border border-slate-100 dark:border-slate-700">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-700/50 text-slate-500 uppercase text-[10px] font-bold">
                        <tr>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Action</th>
                          <th className="p-2.5">User</th>
                          <th className="p-2.5">Remarks</th>
                          <th className="p-2.5">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700 font-medium">
                        {selectedRequest.auditLogs && selectedRequest.auditLogs.length > 0 ? (
                          selectedRequest.auditLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                  {log.toStatus}
                                </span>
                              </td>
                              <td className="p-2.5 text-slate-700 dark:text-slate-200 font-semibold">
                                {log.fromStatus ? `${log.fromStatus} → ${log.toStatus}` : 'Submitted'}
                              </td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300">
                                {log.actor?.name || log.actionRole || 'System'}
                              </td>
                              <td className="p-2.5 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                                {log.comment || '—'}
                              </td>
                              <td className="p-2.5 text-slate-400 text-[11px] whitespace-nowrap">
                                {new Date(log.createdAt).toLocaleString()}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="5" className="p-3 text-center text-slate-400">No audit logs available</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="mt-4 text-right border-t border-slate-100 dark:border-slate-700 pt-3">
                <button onClick={() => { setShowDetailsDrawer(false); setSelectedRequest(null); }} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold">
                  Close
                </button>
              </div>
            </>
          );
        })()}
      </Drawer>
    </div>
  );
};

export default Dashboard;
