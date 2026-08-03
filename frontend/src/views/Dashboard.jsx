import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectCurrentUser } from '../store/slices/authSlice.js';
import { setWalletData } from '../store/slices/walletSlice.js';
import api from '../services/api.js';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { Doughnut } from 'react-chartjs-2';
import {
  FiPlus,
  FiDollarSign,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiFolder,
  FiTrendingUp,
  FiLayers,
  FiHelpCircle,
  FiCreditCard,
  FiList,
  FiFileText,
  FiCheckSquare,
} from 'react-icons/fi';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const createRequestSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
  amount: z.coerce.number().positive('Amount must be positive'),
  category: z.string().min(1, 'Category is required'),
  attachmentUrl: z.string().optional(),
});

const issueChequeSchema = z.object({
  chequeNumber: z.string().min(1, 'Cheque number is required'),
  bankName: z.string().min(2, 'Bank name is required'),
  amount: z.coerce.number().positive('Amount must be positive'),
});

const replenishSchema = z.object({
  amount: z.coerce.number().positive('Amount must be positive'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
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

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState([]);

  // Modals & Panels
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showReplenishModal, setShowReplenishModal] = useState(false);
  const [showChequeModal, setShowChequeModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);

  // Form states for reviews
  const [approvedAmountInput, setApprovedAmountInput] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [clarificationQuestion, setClarificationQuestion] = useState('');
  const [clarificationAnswer, setClarificationAnswer] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Submit forms
  const { register: requestReg, handleSubmit: requestSubmit, formState: { errors: requestErrors }, reset: requestReset } = useForm({
    resolver: zodResolver(createRequestSchema),
  });

  const { register: chequeReg, handleSubmit: chequeSubmit, formState: { errors: chequeErrors }, reset: chequeReset } = useForm({
    resolver: zodResolver(issueChequeSchema),
  });

  const { register: replenishReg, handleSubmit: replenishSubmit, formState: { errors: replenishErrors }, reset: replenishReset } = useForm({
    resolver: zodResolver(replenishSchema),
  });

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [statsRes, requestsRes, walletRes, ledgerRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/requests'),
        api.get('/users/wallet'),
        api.get('/users/wallet/ledger'),
      ]);
      setStats(statsRes.data.data);
      setRequests(requestsRes.data.data);
      setWallet(walletRes.data.data);
      setLedger(ledgerRes.data.data);
      dispatch(setWalletData({ wallet: walletRes.data.data, ledger: ledgerRes.data.data }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const toggleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(i => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === requests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(requests.map(r => r.id));
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    try {
      await api.post('/admin/bulk-action', {
        action,
        requestIds: selectedIds,
        comment: `Bulk ${action} executed by ${user.role}`,
      });
      setSelectedIds([]);
      fetchDashboardData();
    } catch (err) {
      alert('Bulk action failed.');
    }
  };

  const openReviewModal = async (r) => {
    try {
      const res = await api.get(`/requests/${r.id}`);
      setSelectedRequest(res.data.data);
      setApprovedAmountInput(res.data.data.approvedAmount || res.data.data.requestedAmount);
      setReviewComment('');
      setClarificationQuestion('');
      setClarificationAnswer('');
      setReviewError('');
    } catch (err) {
      alert('Failed to load request details.');
    }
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

  const handleReplenishPool = async (data) => {
    try {
      await api.post('/requests/replenish', data);
      setShowReplenishModal(false);
      replenishReset();
      fetchDashboardData();
    } catch (err) {
      alert(err.response?.data?.message || 'Replenishment failed.');
    }
  };

  const handlePrincipalReview = async (actionType) => {
    try {
      setReviewError('');
      let status = '';
      let reqAmount = parseFloat(approvedAmountInput);

      if (actionType === 'FULL_APPROVE') {
        status = 'APPROVED_PRINCIPAL';
        reqAmount = parseFloat(selectedRequest.requestedAmount);
      } else if (actionType === 'PARTIAL_APPROVE') {
        status = 'PARTIAL_APPROVED_PRINCIPAL';
        if (isNaN(reqAmount) || reqAmount <= 0 || reqAmount >= parseFloat(selectedRequest.requestedAmount)) {
          setReviewError('Partial approval amount must be positive and less than requested amount.');
          return;
        }
      } else if (actionType === 'REJECT') {
        status = 'REJECTED_PRINCIPAL';
        if (!reviewComment.trim()) {
          setReviewError('Comment is mandatory when rejecting requests.');
          return;
        }
      } else if (actionType === 'CLARIFICATION') {
        status = 'CLARIFICATION_REQUESTED';
        if (!clarificationQuestion.trim()) {
          setReviewError('Question is mandatory when requesting clarification.');
          return;
        }
      }

      await api.post(`/requests/${selectedRequest.id}/principal-review`, {
        status,
        approvedAmount: reqAmount,
        comment: reviewComment,
        clarificationQuestion,
      });

      setSelectedRequest(null);
      fetchDashboardData();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Review failed.');
    }
  };

  const handleFinanceReview = async (actionType) => {
    try {
      setReviewError('');
      let status = '';
      let reqAmount = parseFloat(approvedAmountInput);

      if (actionType === 'FULL_APPROVE') {
        status = 'APPROVED_FINANCE';
      } else if (actionType === 'PARTIAL_APPROVE') {
        status = 'PARTIAL_APPROVED_FINANCE';
        if (isNaN(reqAmount) || reqAmount <= 0) {
          setReviewError('Enter a valid partial approval amount.');
          return;
        }
      } else if (actionType === 'REJECT') {
        status = 'REJECTED_FINANCE';
        if (!reviewComment.trim()) {
          setReviewError('Comment is mandatory when rejecting requests.');
          return;
        }
      } else if (actionType === 'CLARIFICATION') {
        status = 'CLARIFICATION_REQUESTED';
        if (!clarificationQuestion.trim()) {
          setReviewError('Question is mandatory when requesting clarification.');
          return;
        }
      }

      await api.post(`/requests/${selectedRequest.id}/finance-review`, {
        status,
        approvedAmount: reqAmount,
        comment: reviewComment,
        clarificationQuestion,
      });

      setSelectedRequest(null);
      fetchDashboardData();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Finance review failed.');
    }
  };

  const handleRespondClarification = async () => {
    if (!clarificationAnswer.trim()) {
      setReviewError('Answer is required.');
      return;
    }
    try {
      setReviewError('');
      await api.post(`/requests/${selectedRequest.id}/respond-clarification`, {
        clarificationAnswer,
      });
      setSelectedRequest(null);
      fetchDashboardData();
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Failed to submit response.');
    }
  };

  const handleIssueCheque = async (data) => {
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

  const handleCreditWallet = async (reqId) => {
    try {
      await api.post(`/requests/${reqId}/credit-wallet`);
      fetchDashboardData();
      if (selectedRequest) setSelectedRequest(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Wallet credit failed.');
    }
  };

  const handleSettleExpense = async (reqId) => {
    try {
      await api.post(`/requests/${reqId}/settle-expense`, {
        receiptUrl: 'http://example.com/receipt.pdf',
        notes: 'Settled against wallet balance',
      });
      fetchDashboardData();
      if (selectedRequest) setSelectedRequest(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Expense settlement failed.');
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

  const doughnutData = {
    labels: stats?.categoryChart?.map((c) => c.category) || ['No Data'],
    datasets: [
      {
        data: stats?.categoryChart?.map((c) => c.amount) || [1],
        backgroundColor: ['#3338A0', '#FCC61D', '#4E53BD', '#FDD758', '#94A3B8'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  return (
    <div className="space-y-8">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Hello, {user.name}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Lifecycle: Staff → Principal → Finance → Cheque → Wallet → Expense</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {user.role === 'Staff' && (
            <button
              onClick={() => setShowRequestModal(true)}
              className="flex items-center gap-2 px-5 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg shadow-primary-10/40 transition text-sm"
            >
              <FiPlus className="text-lg" />
              <span>Request Cash</span>
            </button>
          )}
          {user.role === 'Finance Head' && (
            <button
              onClick={() => setShowReplenishModal(true)}
              className="flex items-center gap-2 px-5 py-3 bg-primary hover:bg-primary-dark text-white font-bold rounded-xl shadow-lg shadow-primary-10/40 transition text-sm"
            >
              <FiPlus className="text-lg" />
              <span>Replenish Cash Pool</span>
            </button>
          )}
          <button
            onClick={() => setShowLedgerModal(true)}
            className="flex items-center gap-2 px-4 py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-xl transition text-sm"
          >
            <FiList className="text-lg" />
            <span>Wallet Ledger ({wallet ? `$${parseFloat(wallet.balance).toFixed(2)}` : '$0.00'})</span>
          </button>
        </div>
      </div>

      {/* METRICS CARDS */}
      {user.role === 'Staff' && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-primary-10 text-primary rounded-xl flex items-center justify-center text-xl font-bold">
              <FiDollarSign />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">My Wallet Balance</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(wallet?.balance || 0).toFixed(2)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-slate-100 text-slate-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiFolder />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Requested</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(stats?.totalRequested || 0).toFixed(2)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiClock />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Workflow</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(stats?.totalPending || 0).toFixed(2)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiCheckCircle />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Credited</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(stats?.totalPaid || 0).toFixed(2)}</h3>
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
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Decisions</p>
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

      {user.role === 'Finance Head' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-primary-10 text-primary rounded-xl flex items-center justify-center text-xl font-bold">
              <FiDollarSign />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Cash Pool Balance</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(stats?.poolBalance || 0).toFixed(2)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiTrendingUp />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Cheques Issued / Disbursed</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(stats?.totalDisbursed || 0).toFixed(2)}</h3>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-xl font-bold">
              <FiLayers />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pending Finance Action</p>
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">${parseFloat(stats?.pendingDisbursements || 0).toFixed(2)}</h3>
            </div>
          </div>
        </div>
      )}

      {/* BULK ACTION TOOLBAR (FOR PRINCIPAL & FINANCE HEAD) */}
      {(user.role === 'Principal' || user.role === 'Finance Head') && selectedIds.length > 0 && (
        <div className="p-4 bg-primary text-white rounded-2xl flex items-center justify-between shadow-lg animate-fade-in">
          <div className="flex items-center gap-2 text-xs font-bold">
            <FiCheckSquare className="text-lg text-secondary" />
            <span>{selectedIds.length} request(s) selected for bulk action</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBulkAction('REJECT')}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs"
            >
              Bulk Reject
            </button>
            <button
              onClick={() => handleBulkAction('APPROVE')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs"
            >
              Bulk Approve Selected
            </button>
          </div>
        </div>
      )}

      {/* REQUESTS WORKFLOW TABLE & CHART */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 overflow-hidden">
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Complete Petty Cash Requests Workflow</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  {(user.role === 'Principal' || user.role === 'Finance Head') && (
                    <th className="pb-3 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === requests.length && requests.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded text-primary focus:ring-primary"
                      />
                    </th>
                  )}
                  <th className="pb-3">Title & Staff</th>
                  <th className="pb-3">Requested</th>
                  <th className="pb-3">Approved</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-700 text-sm">
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-6 text-center text-slate-400">
                      No request records found.
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/50 transition">
                      {(user.role === 'Principal' || user.role === 'Finance Head') && (
                        <td className="py-3.5 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(r.id)}
                            onChange={() => toggleSelect(r.id)}
                            className="rounded text-primary focus:ring-primary"
                          />
                        </td>
                      )}
                      <td className="py-3.5 pr-2">
                        <p className="font-semibold text-slate-800 dark:text-white">{r.title}</p>
                        <span className="text-xs text-slate-400">By {r.requester?.name || 'Staff'}</span>
                      </td>
                      <td className="py-3.5 font-medium text-slate-700 dark:text-slate-200">${parseFloat(r.requestedAmount).toFixed(2)}</td>
                      <td className="py-3.5 font-semibold text-emerald-600">
                        {r.approvedAmount ? `$${parseFloat(r.approvedAmount).toFixed(2)}` : '-'}
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            r.status === 'SUBMITTED'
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
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3.5 text-right space-x-2">
                        <button
                          onClick={() => openReviewModal(r)}
                          className="text-xs font-bold text-primary dark:text-secondary hover:underline"
                        >
                          Details & Trail
                        </button>
                        {user.role === 'Staff' && r.status === 'CHEQUE_ISSUED' && (
                          <button
                            onClick={() => handleCreditWallet(r.id)}
                            className="text-xs px-2 py-1 bg-emerald-600 text-white rounded font-bold hover:bg-emerald-700"
                          >
                            Credit Wallet
                          </button>
                        )}
                        {user.role === 'Staff' && r.status === 'WALLET_CREDITED' && (
                          <button
                            onClick={() => handleSettleExpense(r.id)}
                            className="text-xs px-2 py-1 bg-primary text-white rounded font-bold hover:bg-primary-dark"
                          >
                            Settle Expense
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Side Chart panel */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 flex flex-col items-center justify-center">
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-6 self-start">Expense Distribution</h3>
          {stats?.categoryChart && stats.categoryChart.length > 0 ? (
            <div className="h-64 w-64 flex items-center justify-center">
              <Doughnut
                data={doughnutData}
                options={{
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { boxWidth: 12, font: { size: 11, family: 'Inter' } },
                    },
                  },
                  maintainAspectRatio: false,
                }}
              />
            </div>
          ) : (
            <div className="text-slate-400 text-sm py-12 flex flex-col items-center gap-2">
              <span>📊</span>
              <span>No expense data to analyze yet.</span>
            </div>
          )}
        </div>
      </div>

      {/* REQUEST CREATION MODAL */}
      {showRequestModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700 relative">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4">Request Petty Cash</h3>
            <form onSubmit={requestSubmit(handleCreateRequest)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Office Supplies & Printing"
                  {...requestReg('title')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary text-sm"
                />
                {requestErrors.title && <p className="text-xs text-red-500 mt-1">{requestErrors.title.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Requested Amount ($)</label>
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
                  placeholder="Provide justification..."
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
          </div>
        </div>
      )}

      {/* CHEQUE ISSUANCE MODAL */}
      {showChequeModal && selectedRequest && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Issue Cheque</h3>
            <p className="text-xs text-slate-400 mb-4">Request: {selectedRequest.title}</p>
            <form onSubmit={chequeSubmit(handleIssueCheque)} className="space-y-4">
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
                  placeholder="National Reserve Bank"
                  {...chequeReg('bankName')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 dark:text-white text-sm"
                />
                {chequeErrors.bankName && <p className="text-xs text-red-500 mt-1">{chequeErrors.bankName.message}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Cheque Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  defaultValue={selectedRequest.approvedAmount || selectedRequest.requestedAmount}
                  {...chequeReg('amount')}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:bg-slate-700 text-sm font-bold text-emerald-600"
                />
                {chequeErrors.amount && <p className="text-xs text-red-500 mt-1">{chequeErrors.amount.message}</p>}
              </div>

              <div className="flex gap-3 justify-end pt-4">
                <button type="button" onClick={() => setShowChequeModal(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 rounded-xl text-sm font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold">
                  Issue Cheque
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL & AUDIT TIMELINE MODAL */}
      {selectedRequest && !showChequeModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-700 relative max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-1">{selectedRequest.title}</h3>
            <p className="text-xs text-slate-400 mb-4">Status: <strong className="text-primary">{selectedRequest.status}</strong></p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6 bg-slate-50 dark:bg-slate-700/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs">
              <div>
                <span className="text-slate-400 font-semibold uppercase">Requested</span>
                <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">${parseFloat(selectedRequest.requestedAmount).toFixed(2)}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Approved</span>
                <p className="text-sm font-bold text-emerald-600 mt-0.5">${parseFloat(selectedRequest.approvedAmount || selectedRequest.requestedAmount).toFixed(2)}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Category</span>
                <p className="text-sm font-bold text-slate-800 dark:text-white mt-0.5">{selectedRequest.category}</p>
              </div>
            </div>

            {/* AUDIT TRAIL TIMELINE */}
            <div className="mb-6">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-1.5"><FiFileText /> Status Audit History</h4>
              <div className="space-y-3 border-l-2 border-slate-200 dark:border-slate-700 ml-3 pl-4">
                {selectedRequest.auditLogs && selectedRequest.auditLogs.map((log) => (
                  <div key={log.id} className="relative">
                    <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full bg-primary ring-4 ring-white dark:ring-slate-800"></span>
                    <p className="text-xs font-bold text-slate-800 dark:text-white">{log.fromStatus ? `${log.fromStatus} → ${log.toStatus}` : log.toStatus}</p>
                    <span className="text-[11px] text-slate-400">By {log.actor?.name || log.actionRole} ({new Date(log.createdAt).toLocaleString()})</span>
                    {log.comment && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 bg-slate-50 dark:bg-slate-700 p-2 rounded-lg border border-slate-100 dark:border-slate-600">"{log.comment}"</p>}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 text-right border-t border-slate-100 dark:border-slate-700 pt-3">
              <button onClick={() => setSelectedRequest(null)} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
