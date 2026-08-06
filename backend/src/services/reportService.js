import { Op } from 'sequelize';
import {
  PettyCashRequest,
  ExpenseEntry,
  Wallet,
  WalletLedger,
  User,
  RequestAuditLog,
} from '../models/index.js';
import cacheService from './cacheService.js';

class ReportService {
  async getReport(reportType, { startDate, endDate, category, userId, status }) {
    const cacheKey = `report:${reportType}:${startDate || ''}:${endDate || ''}:${category || ''}:${userId || ''}:${status || ''}`;
    const cachedData = await cacheService.get(cacheKey);
    if (cachedData) {
      return cachedData;
    }

    let reportResult = {};

    switch (reportType) {
      case 'wallet':
        reportResult = await this.generateWalletReport({ userId });
        break;
      case 'expense':
        reportResult = await this.generateExpenseReport({
          startDate,
          endDate,
          category,
          userId,
          status,
        });
        break;
      case 'ledger':
        reportResult = await this.generateLedgerReport({ startDate, endDate, userId, status });
        break;
      case 'audit':
        reportResult = await this.generateAuditReport({ startDate, endDate, status });
        break;
      case 'category':
        reportResult = await this.generateCategoryReport({ startDate, endDate, status });
        break;
      case 'monthly':
        reportResult = await this.generateMonthlyReport({ startDate, endDate, status });
        break;
      case 'user':
        reportResult = await this.generateUserReport({ startDate, endDate, status });
        break;
      case 'approval':
        reportResult = await this.generateApprovalReport();
        break;
      case 'rejected':
        reportResult = await this.generateRejectedReport();
        break;
      case 'pending':
        reportResult = await this.generatePendingReport();
        break;
      default:
        throw new Error(`Unsupported report type: ${reportType}`);
    }

    await cacheService.set(cacheKey, reportResult, 300); // 5 min cache
    return reportResult;
  }

  async generateWalletReport({ userId }) {
    const where = userId ? { userId } : {};
    const wallets = await Wallet.findAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'role'] }],
    });

    const rows = [];
    let totalOrgBalance = 0;

    for (const w of wallets) {
      const balance = parseFloat(w.balance);
      totalOrgBalance += balance;

      const credits = await WalletLedger.findAll({ where: { walletId: w.id, type: 'CREDIT' } });
      const debits = await WalletLedger.findAll({ where: { walletId: w.id, type: 'DEBIT' } });

      const totalCredited = credits.reduce((sum, c) => sum + parseFloat(c.amount), 0);
      const totalDebited = debits.reduce((sum, d) => sum + parseFloat(d.amount), 0);
      const isLowBalance = totalCredited > 0 && balance / totalCredited < 0.2;

      rows.push({
        userName: w.user?.name || 'Unknown',
        email: w.user?.email || '',
        role: w.user?.role || '',
        currentBalance: balance,
        totalCredited,
        totalDebited,
        isLowBalance,
      });
    }

    return {
      title: 'Wallet Balances & Allocation Report',
      summary: { totalWallets: wallets.length, totalOrgBalance },
      data: rows,
    };
  }

  async generateExpenseReport({ startDate, endDate, category, userId }) {
    const where = {};
    if (userId) where.userId = userId;
    if (category) where.category = category;
    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) where.expenseDate[Op.gte] = startDate;
      if (endDate) where.expenseDate[Op.lte] = endDate;
    }

    const expenses = await ExpenseEntry.findAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
      order: [['expenseDate', 'DESC']],
    });

    let totalExpenseAmount = 0;
    const rows = expenses.map((e) => {
      const amt = parseFloat(e.amount);
      totalExpenseAmount += amt;
      return {
        id: e.id,
        title: e.title,
        vendor: e.vendor,
        category: e.category,
        amount: amt,
        expenseDate: e.expenseDate,
        staffName: e.user?.name || 'Staff',
      };
    });

    return {
      title: 'Detailed Itemized Expenses Report',
      summary: { totalExpensesCount: expenses.length, totalExpenseAmount },
      data: rows,
    };
  }

  getRequestStatuses(status) {
    if (status === 'Pending') {
      return [
        'SUBMITTED',
        'APPROVED_PRINCIPAL',
        'PARTIAL_APPROVED_PRINCIPAL',
        'CLARIFICATION_REQUESTED',
        'EXPIRED_RETURNED',
      ];
    }
    if (status === 'Approved') {
      return [
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
      ];
    }
    if (status === 'Rejected') {
      return ['REJECTED_PRINCIPAL', 'REJECTED_FINANCE'];
    }
    return null;
  }

  async generateLedgerReport({ startDate, endDate, userId, status }) {
    const where = {};
    if (userId) where.userId = userId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setUTCHours(0, 0, 0, 0);
        where.createdAt[Op.gte] = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        where.createdAt[Op.lte] = end;
      }
    }

    const requestStatuses = this.getRequestStatuses(status);
    const include = [
      { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
      { model: User, as: 'performer', attributes: ['id', 'name'] },
    ];

    if (status && status !== 'All') {
      include.push({
        model: PettyCashRequest,
        as: 'request',
        where: { status: requestStatuses },
        required: true,
      });
    }

    const ledgers = await WalletLedger.findAll({
      where,
      include,
      order: [['createdAt', 'DESC']],
    });

    const rows = ledgers.map((l) => ({
      date: l.createdAt,
      type: l.type,
      reference:
        l.referenceNumber ||
        (l.chequeNumber ? `REF-${l.chequeNumber}` : `REF-${l.id.substring(0, 8)}`),
      description: l.description,
      credit: l.type === 'CREDIT' ? parseFloat(l.amount) : 0,
      debit: l.type === 'DEBIT' ? parseFloat(l.amount) : 0,
      runningBalance: parseFloat(l.balanceAfter),
      createdBy: l.performer?.name || 'System',
    }));

    return {
      title: 'Wallet Ledger Immutable Audit Log Report',
      summary: { totalTransactionsCount: ledgers.length },
      data: rows,
    };
  }

  async generateCategoryReport({ startDate, endDate, status }) {
    const where = {};
    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) where.expenseDate[Op.gte] = startDate;
      if (endDate) where.expenseDate[Op.lte] = endDate;
    }

    const requestStatuses = this.getRequestStatuses(status);
    const include = [];
    if (status && status !== 'All') {
      include.push({
        model: PettyCashRequest,
        as: 'request',
        where: { status: requestStatuses },
        required: true,
      });
    }

    const expenses = await ExpenseEntry.findAll({ where, include });

    const categoryMap = {};
    let grandTotal = 0;

    expenses.forEach((e) => {
      const amt = parseFloat(e.amount);
      grandTotal += amt;
      categoryMap[e.category] = (categoryMap[e.category] || 0) + amt;
    });

    const rows = Object.keys(categoryMap).map((cat) => {
      const total = categoryMap[cat];
      return {
        category: cat,
        totalAmount: total,
        percentage: grandTotal > 0 ? ((total / grandTotal) * 100).toFixed(2) : '0.00',
      };
    });

    return {
      title: 'Expense Category Distribution Report',
      summary: { totalSpent: grandTotal, categoryCount: rows.length },
      data: rows,
    };
  }

  async generateMonthlyReport({ startDate, endDate, status }) {
    const where = {};
    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) where.expenseDate[Op.gte] = startDate;
      if (endDate) where.expenseDate[Op.lte] = endDate;
    }

    const requestStatuses = this.getRequestStatuses(status);
    const include = [];
    if (status && status !== 'All') {
      include.push({
        model: PettyCashRequest,
        as: 'request',
        where: { status: requestStatuses },
        required: true,
      });
    }

    const expenses = await ExpenseEntry.findAll({
      where,
      include,
      order: [['expenseDate', 'ASC']],
    });

    const monthlyMap = {};

    expenses.forEach((e) => {
      const monthKey = e.expenseDate ? e.expenseDate.substring(0, 7) : 'Unknown';
      monthlyMap[monthKey] = (monthlyMap[monthKey] || 0) + parseFloat(e.amount);
    });

    const rows = Object.keys(monthlyMap).map((m) => ({
      month: m,
      totalAmount: monthlyMap[m],
    }));

    return {
      title: 'Monthly Petty Cash Outflow Trends Report',
      summary: { totalMonthsTracked: rows.length },
      data: rows,
    };
  }

  async generateUserReport({ startDate, endDate, status }) {
    const requestStatuses = this.getRequestStatuses(status);
    const users = await User.findAll({ where: { role: 'Staff' } });
    const rows = [];
    let totalAllUsersSpent = 0;

    for (const u of users) {
      const expensesWhere = { userId: u.id };
      if (startDate || endDate) {
        expensesWhere.expenseDate = {};
        if (startDate) expensesWhere.expenseDate[Op.gte] = startDate;
        if (endDate) expensesWhere.expenseDate[Op.lte] = endDate;
      }

      const include = [];
      if (status && status !== 'All') {
        include.push({
          model: PettyCashRequest,
          as: 'request',
          where: { status: requestStatuses },
          required: true,
        });
      }

      const expenses = await ExpenseEntry.findAll({ where: expensesWhere, include });
      const totalUserSpent = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
      totalAllUsersSpent += totalUserSpent;

      rows.push({
        userName: u.name,
        totalAmount: totalUserSpent,
      });
    }

    const data = rows.map((r) => ({
      userName: r.userName,
      totalAmount: r.totalAmount,
      percentage:
        totalAllUsersSpent > 0
          ? parseFloat(((r.totalAmount / totalAllUsersSpent) * 100).toFixed(2))
          : 0,
    }));

    return {
      title: 'Staff User Utilization Report',
      summary: { totalUsersSpent: totalAllUsersSpent },
      data,
    };
  }

  async generateApprovalReport() {
    const requests = await PettyCashRequest.findAll({
      where: {
        status: {
          [Op.in]: [
            'APPROVED_FINANCE',
            'PARTIAL_APPROVED_FINANCE',
            'CHEQUE_ISSUED',
            'WALLET_CREDITED',
            'EXPENSE_SETTLED',
          ],
        },
      },
      include: [
        { model: User, as: 'requester', attributes: ['name'] },
        { model: User, as: 'principal', attributes: ['name'] },
        { model: User, as: 'finance', attributes: ['name'] },
      ],
    });

    const rows = requests.map((r) => ({
      requestId: r.id,
      title: r.title,
      requester: r.requester?.name || 'Staff',
      principal: r.principal?.name || 'Principal',
      finance: r.finance?.name || 'Finance Head',
      requestedAmount: parseFloat(r.requestedAmount),
      approvedAmount: parseFloat(r.approvedAmount),
      finalStatus: r.status,
    }));

    return {
      title: 'Approved Requests Performance Report',
      summary: { totalApprovedCount: requests.length },
      data: rows,
    };
  }

  async generateRejectedReport() {
    const requests = await PettyCashRequest.findAll({
      where: {
        status: {
          [Op.in]: ['REJECTED_PRINCIPAL', 'REJECTED_FINANCE'],
        },
      },
      include: [{ model: User, as: 'requester', attributes: ['name'] }],
    });

    const rows = requests.map((r) => ({
      requestId: r.id,
      title: r.title,
      requester: r.requester?.name || 'Staff',
      requestedAmount: parseFloat(r.requestedAmount),
      rejectedAtStatus: r.status,
      reason: r.status === 'REJECTED_PRINCIPAL' ? r.principalComment : r.financeComment,
    }));

    return {
      title: 'Rejected Requests & Audit Reasons Report',
      summary: { totalRejectedCount: requests.length },
      data: rows,
    };
  }

  async generatePendingReport() {
    const requests = await PettyCashRequest.findAll({
      where: {
        status: {
          [Op.in]: [
            'SUBMITTED',
            'APPROVED_PRINCIPAL',
            'PARTIAL_APPROVED_PRINCIPAL',
            'CLARIFICATION_REQUESTED',
            'EXPIRED_RETURNED',
          ],
        },
      },
      include: [{ model: User, as: 'requester', attributes: ['name'] }],
    });

    const rows = requests.map((r) => ({
      requestId: r.id,
      title: r.title,
      requester: r.requester?.name || 'Staff',
      requestedAmount: parseFloat(r.requestedAmount),
      currentStatus: r.status,
      createdAt: r.createdAt,
    }));

    return {
      title: 'Pending Requests Lifecycle Report',
      summary: { totalPendingCount: requests.length },
      data: rows,
    };
  }

  async generateAuditReport({ startDate, endDate, status }) {
    const where = {};
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setUTCHours(0, 0, 0, 0);
        where.createdAt[Op.gte] = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);
        where.createdAt[Op.lte] = end;
      }
    }

    const requestStatuses = this.getRequestStatuses(status);
    const include = [{ model: User, as: 'actor', attributes: ['name', 'role'] }];

    if (status && status !== 'All') {
      include.push({
        model: PettyCashRequest,
        where: { status: requestStatuses },
        required: true,
      });
    }

    const logs = await RequestAuditLog.findAll({
      where,
      include,
      order: [['createdAt', 'DESC']],
    });

    const rows = logs.map((l) => ({
      user: l.actor?.name || 'System',
      role: l.actionRole || l.actor?.role || '-',
      action: l.action,
      module: 'Request Lifecycle',
      previousValue: l.fromStatus || '-',
      newValue: l.toStatus || '-',
      dateTime: l.createdAt,
    }));

    return {
      title: 'Global System Audit Lifecycle Report',
      summary: { totalAuditLogsCount: logs.length },
      data: rows,
    };
  }
}

export default new ReportService();
