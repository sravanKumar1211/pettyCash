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
  const [showFinanceEditModal, setShowFinanceEditModal] = useState(false);
  const [showFinanceApproveModal, setShowFinanceApproveModal] = useState(false);
  const [showFinanceRejectDrawer, setShowFinanceRejectDrawer] = useState(false);
  const [financeRejectComment, setFinanceRejectComment] = useState('');
  const [totalSpent, setTotalSpent] = useState(0);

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

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const calls = [
        api.get('/dashboard/stats'),
        api.get('/requests'),
        api.get('/users/wallet'),
        api.get('/users/wallet/ledger'),
      ];
      if (user?.role === 'Staff') {
        calls.push(api.get('/expenses/stats'));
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

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const openDetailModal = async (r) => {
    try {
      const res = await api.get(`/requests/${r.id}`);
      setSelectedRequest(res.data.data);
      setReviewComment('');
      setReviewError('');
    } catch (err) {
      alert('Failed to load request details.');
    }
  };

  const openPrincipalEditModal = (r) => {
    setSelectedRequest(r);
    setPrincipalEditForm({
      title: r.title,
      description: r.description,
      requestedAmount: r.requestedAmount,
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
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed.');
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

      {/* METRICS CARDS */}
      {user.role === 'Staff' && (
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
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiTrendingUp />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Spent</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(totalSpent || 0)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiCheckCircle />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Approved</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{formatINR(stats?.totalPaid || 0)}</h3>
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
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-slate-400">
                      No request records found.
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => {
                    const isPrincipalActionable = user.role === 'Principal' && (r.status === 'SUBMITTED' || r.status === 'EXPIRED_RETURNED' || r.status === 'CLARIFICATION_REQUESTED');
                    const isFinanceActionable = user.role === 'Finance Head' && (r.status === 'APPROVED_PRINCIPAL' || r.status === 'PARTIAL_APPROVED_PRINCIPAL');
                    const isChequeActionable = user.role === 'Principal' && (r.status === 'APPROVED_FINANCE' || r.status === 'PARTIAL_APPROVED_FINANCE');
                    const isFinalized = ['REJECTED_PRINCIPAL', 'REJECTED_FINANCE', 'CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED'].includes(r.status);

                    return (
                      <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/50 transition">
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

                        <td className="py-4 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {/* Dedicated Principal Action Buttons */}
                            {isPrincipalActionable && (
                              <>
                                <button
                                  onClick={() => handlePrincipalAction(r.id, 'APPROVE')}
                                  className="w-[72px] h-7 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                  title="Approve Request"
                                >
                                  <FiCheck className="text-sm stroke-[3]" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  onClick={() => openPrincipalEditModal(r)}
                                  className="w-[72px] h-7 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                  title="Edit Request Details"
                                >
                                  <FiEdit2 className="text-xs" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => handlePrincipalAction(r.id, 'REJECT')}
                                  className="w-[72px] h-7 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                  title="Reject Request"
                                >
                                  <FiX className="text-sm stroke-[3]" />
                                  <span>Reject</span>
                                </button>
                              </>
                            )}

                            {/* Dedicated Finance Action Buttons */}
                            {isFinanceActionable && (
                              <>
                                <button
                                  onClick={() => openFinanceApproveModal(r)}
                                  className="w-[72px] h-7 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                  title="Approve Full or Partial Amount"
                                >
                                  <FiCheck className="text-sm stroke-[3]" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  onClick={() => openFinanceEditModal(r)}
                                  className="w-[72px] h-7 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                  title="Edit Approved Amount & Remarks"
                                >
                                  <FiEdit2 className="text-xs" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => openFinanceRejectDrawer(r)}
                                  className="w-[72px] h-7 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                  title="Reject Request"
                                >
                                  <FiX className="text-sm stroke-[3]" />
                                  <span>Reject</span>
                                </button>
                              </>
                            )}

                            {/* Dedicated Cheque Issuance Button */}
                            {isChequeActionable && (
                              <button
                                onClick={() => openChequeModal(r)}
                                className="px-3 h-7 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                                title="Issue Cheque and Credit Wallet"
                              >
                                <FiCreditCard className="text-xs" />
                                <span>Issue Cheque</span>
                              </button>
                            )}

                            {/* Processed Lock Indicator */}
                            {isFinalized && !isChequeActionable && (
                              <span className="text-[11px] text-slate-400 font-semibold inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded-md">
                                <FiLock className="text-xs" /> Processed
                              </span>
                            )}

                            {/* Details Link */}
                            <button
                              onClick={() => openDetailModal(r)}
                              className="text-xs font-bold text-primary dark:text-secondary hover:underline px-1 py-0.5"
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Requested Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={principalEditForm.requestedAmount}
                    onChange={(e) => setPrincipalEditForm({ ...principalEditForm, requestedAmount: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm font-bold text-emerald-600"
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
        isOpen={Boolean(selectedRequest && !showChequeModal && !showPrincipalEditModal && !showFinanceEditModal && !showFinanceApproveModal && !showFinanceRejectDrawer)}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest?.title || 'Request Details'}
      >
        {selectedRequest && (
          <>
            <p className="text-xs text-slate-400 mb-4">Status: <strong className="text-primary">{selectedRequest.status}</strong></p>

            <div className="grid grid-cols-2 gap-3 mb-6 bg-slate-50 dark:bg-slate-700/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs">
              <div>
                <span className="text-slate-400 font-semibold uppercase">Requested Amount</span>
                <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">{formatINR(selectedRequest.requestedAmount)}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Approved Amount</span>
                <p className="text-sm font-bold text-emerald-600 mt-0.5">
                  {['CHEQUE_ISSUED', 'WALLET_CREDITED', 'EXPENSE_SETTLED', 'APPROVED_FINANCE', 'PARTIAL_APPROVED_FINANCE'].includes(selectedRequest.status) && selectedRequest.approvedAmount != null
                    ? formatINR(selectedRequest.approvedAmount)
                    : '—'}
                </p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Difference</span>
                <p className="text-sm font-bold text-rose-600 mt-0.5">{formatINR(selectedRequest.difference || 0)}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Category</span>
                <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">{selectedRequest.category}</p>
              </div>
            </div>

            {/* PRINCIPAL RECOMMENDATION DETAILS */}
            {(selectedRequest.principalRecommendedAmount != null || selectedRequest.principalComment) && (
              <div className="mb-6 bg-amber-50/70 dark:bg-amber-900/20 p-4 rounded-2xl border border-amber-200/70 dark:border-amber-700/50 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">Principal Recommended Amount</span>
                  <span className="text-sm font-extrabold text-amber-900 dark:text-amber-200">
                    {selectedRequest.principalRecommendedAmount != null ? formatINR(selectedRequest.principalRecommendedAmount) : '—'}
                  </span>
                </div>
                {selectedRequest.principalComment && (
                  <p className="text-slate-700 dark:text-slate-300 text-xs">
                    <strong>Principal Remarks:</strong> "{selectedRequest.principalComment}"
                  </p>
                )}
                {selectedRequest.principalActionDate && (
                  <p className="text-[11px] text-slate-400 text-right">
                    Edited On: {new Date(selectedRequest.principalActionDate).toLocaleString()}
                  </p>
                )}
              </div>
            )}

            {/* FINANCE RECOMMENDATION DETAILS */}
            {(selectedRequest.approvedAmount != null || selectedRequest.financeComment) && (
              <div className="mb-6 bg-emerald-50/70 dark:bg-emerald-900/20 p-4 rounded-2xl border border-emerald-200/70 dark:border-emerald-700/50 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Finance Approved Amount</span>
                  <span className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    {selectedRequest.approvedAmount != null ? formatINR(selectedRequest.approvedAmount) : '—'}
                  </span>
                </div>
                {selectedRequest.financeComment && (
                  <p className="text-slate-700 dark:text-slate-300 text-xs">
                    <strong>Finance Remarks:</strong> "{selectedRequest.financeComment}"
                  </p>
                )}
                {selectedRequest.financeActionDate && (
                  <p className="text-[11px] text-slate-400 text-right">
                    Approved On: {new Date(selectedRequest.financeActionDate).toLocaleString()}
                  </p>
                )}
              </div>
            )}

            {/* AUDIT TRAIL TIMELINE */}
            <div className="mb-6">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-1.5"><FiFileText /> Status Audit History</h4>
              <div className="space-y-3 border-l-2 border-slate-200 dark:border-slate-700 ml-3 pl-4">
                {selectedRequest.auditLogs && selectedRequest.auditLogs.map((log) => (
                  <div key={log.id} className="relative">
                    <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full bg-primary ring-4 ring-white dark:ring-slate-800"></span>
                    <p className="text-xs font-bold text-slate-800 dark:text-white">{log.fromStatus ? `${log.fromStatus} → ${log.toStatus}` : log.toStatus}</p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span>By {log.actor?.name || log.actionRole} ({new Date(log.createdAt).toLocaleString()})</span>
                      {log.ipAddress && <span>• IP: {log.ipAddress}</span>}
                    </div>
                    {log.comment && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 bg-slate-50 dark:bg-slate-700 p-2 rounded-lg border border-slate-100 dark:border-slate-600 font-mono whitespace-pre-wrap">"{log.comment}"</p>}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 text-right border-t border-slate-100 dark:border-slate-700 pt-3">
              <button onClick={() => setSelectedRequest(null)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold">
                Close
              </button>
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
};

export default Dashboard;
