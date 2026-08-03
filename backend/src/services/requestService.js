import { sequelize, PettyCashRequest, RequestAuditLog, Cheque, User } from '../models/index.js';
import requestRepository from '../repositories/requestRepository.js';
import transactionRepository from '../repositories/transactionRepository.js';
import cashPoolRepository from '../repositories/cashPoolRepository.js';
import walletRepository from '../repositories/walletRepository.js';
import queueService from './queueService.js';
import { REQUEST_STATUS, validateStateTransition } from '../utils/stateMachine.js';

class RequestService {
  async createRequest(userId, requestData) {
    const t = await sequelize.transaction();
    try {
      const request = await PettyCashRequest.create({
        ...requestData,
        userId,
        requestedAmount: requestData.amount,
        approvedAmount: requestData.amount,
        status: REQUEST_STATUS.SUBMITTED,
      }, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: null,
        toStatus: REQUEST_STATUS.SUBMITTED,
        actionBy: userId,
        actionRole: 'Staff',
        comment: 'Initial cash request submission.',
        approvedAmount: requestData.amount,
      }, { transaction: t });

      await t.commit();
      return request;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getRequests(user) {
    if (user.role === 'Staff') {
      return requestRepository.findAll({ userId: user.id });
    }
    return requestRepository.findAll();
  }

  async getRequestById(id) {
    return requestRepository.findById(id);
  }

  async principalReview(principalUser, requestId, { status, approvedAmount, comment, clarificationQuestion }) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    validateStateTransition(request.status, status);

    const t = await sequelize.transaction();
    try {
      const finalAmount = approvedAmount ? parseFloat(approvedAmount) : parseFloat(request.requestedAmount);

      const updateData = {
        status,
        principalId: principalUser.id,
        principalComment: comment || null,
        principalActionDate: new Date(),
        approvedAmount: finalAmount,
      };

      if (status === REQUEST_STATUS.CLARIFICATION_REQUESTED) {
        if (!clarificationQuestion) throw new Error('Clarification question is required.');
        updateData.clarificationQuestion = clarificationQuestion;
      }

      const updated = await request.update(updateData, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: request.status,
        toStatus: status,
        actionBy: principalUser.id,
        actionRole: 'Principal',
        comment: comment || clarificationQuestion || null,
        approvedAmount: finalAmount,
      }, { transaction: t });

      await t.commit();

      await queueService.addNotificationJob('status-changed', {
        token: `mock-token-${request.userId}`,
        title: 'Principal Review Update',
        body: `Your request "${request.title}" status is now ${status}.`,
        data: { requestId: request.id },
      });

      return updated;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async financeReview(financeUser, requestId, { status, approvedAmount, comment, clarificationQuestion }) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    validateStateTransition(request.status, status);

    const t = await sequelize.transaction();
    try {
      const finalAmount = approvedAmount ? parseFloat(approvedAmount) : parseFloat(request.approvedAmount || request.requestedAmount);

      const updateData = {
        status,
        financeId: financeUser.id,
        financeComment: comment || null,
        financeActionDate: new Date(),
        approvedAmount: finalAmount,
      };

      if (status === REQUEST_STATUS.CLARIFICATION_REQUESTED) {
        if (!clarificationQuestion) throw new Error('Clarification question is required.');
        updateData.clarificationQuestion = clarificationQuestion;
      }

      const updated = await request.update(updateData, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: request.status,
        toStatus: status,
        actionBy: financeUser.id,
        actionRole: 'Finance Head',
        comment: comment || clarificationQuestion || null,
        approvedAmount: finalAmount,
      }, { transaction: t });

      await t.commit();

      await queueService.addNotificationJob('status-changed', {
        token: `mock-token-${request.userId}`,
        title: 'Finance Review Update',
        body: `Your request "${request.title}" status is now ${status}.`,
        data: { requestId: request.id },
      });

      return updated;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async respondClarification(user, requestId, { clarificationAnswer }) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (request.status !== REQUEST_STATUS.CLARIFICATION_REQUESTED) {
      throw new Error('Request is not currently awaiting clarification.');
    }

    validateStateTransition(request.status, REQUEST_STATUS.SUBMITTED);

    const t = await sequelize.transaction();
    try {
      const updated = await request.update({
        status: REQUEST_STATUS.SUBMITTED,
        clarificationAnswer,
      }, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: REQUEST_STATUS.CLARIFICATION_REQUESTED,
        toStatus: REQUEST_STATUS.SUBMITTED,
        actionBy: user.id,
        actionRole: user.role,
        comment: `Staff Clarification Answer: ${clarificationAnswer}`,
      }, { transaction: t });

      await t.commit();
      return updated;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async issueCheque(financeUser, requestId, { chequeNumber, bankName, issueDate, amount }) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    validateStateTransition(request.status, REQUEST_STATUS.CHEQUE_ISSUED);

    const t = await sequelize.transaction();
    try {
      const chequeAmount = amount ? parseFloat(amount) : parseFloat(request.approvedAmount);

      // Deduct from global cash pool
      await cashPoolRepository.updateBalance(chequeAmount, 'Debit', t);

      // Log global pool debit transaction
      await transactionRepository.create({
        requestId: request.id,
        type: 'Debit',
        amount: chequeAmount,
        description: `Cheque Issued (#${chequeNumber}) for: ${request.title}`,
        performedBy: financeUser.id,
      }, t);

      // Create Cheque record
      const cheque = await Cheque.create({
        requestId: request.id,
        chequeNumber,
        bankName,
        issueDate: issueDate || new Date(),
        amount: chequeAmount,
        issuedBy: financeUser.id,
        status: 'ISSUED',
      }, { transaction: t });

      const updated = await request.update({
        status: REQUEST_STATUS.CHEQUE_ISSUED,
        approvedAmount: chequeAmount,
      }, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: request.status,
        toStatus: REQUEST_STATUS.CHEQUE_ISSUED,
        actionBy: financeUser.id,
        actionRole: 'Finance Head',
        comment: `Cheque #${chequeNumber} issued (${bankName}) for $${chequeAmount}`,
        approvedAmount: chequeAmount,
      }, { transaction: t });

      await t.commit();
      return { request: updated, cheque };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async creditWallet(user, requestId) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    validateStateTransition(request.status, REQUEST_STATUS.WALLET_CREDITED);

    const t = await sequelize.transaction();
    try {
      const cheque = await Cheque.findOne({ where: { requestId: request.id } });
      if (cheque) {
        await cheque.update({ status: 'CLEARED' }, { transaction: t });
      }

      // Credit user's wallet
      const { wallet, ledger } = await walletRepository.creditWallet({
        userId: request.userId,
        amount: request.approvedAmount,
        description: `Wallet Credited via Cheque for: ${request.title}`,
        requestId: request.id,
        chequeId: cheque ? cheque.id : null,
        performedBy: user.id,
        dbTransaction: t,
      });

      const updated = await request.update({
        status: REQUEST_STATUS.WALLET_CREDITED,
      }, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: request.status,
        toStatus: REQUEST_STATUS.WALLET_CREDITED,
        actionBy: user.id,
        actionRole: user.role,
        comment: `Wallet credited with $${request.approvedAmount}. New Balance: $${wallet.balance}`,
      }, { transaction: t });

      await t.commit();
      return { request: updated, wallet, ledger };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async settleExpense(user, requestId, { receiptUrl, notes }) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    validateStateTransition(request.status, REQUEST_STATUS.EXPENSE_SETTLED);

    const t = await sequelize.transaction();
    try {
      // Debit user's wallet to settle expense
      const { wallet, ledger } = await walletRepository.debitWallet({
        userId: request.userId,
        amount: request.approvedAmount,
        description: `Expense Settled: ${request.title}`,
        requestId: request.id,
        performedBy: user.id,
        dbTransaction: t,
      });

      const updated = await request.update({
        status: REQUEST_STATUS.EXPENSE_SETTLED,
        receiptUrl: receiptUrl || request.receiptUrl,
      }, { transaction: t });

      await RequestAuditLog.create({
        requestId: request.id,
        fromStatus: request.status,
        toStatus: REQUEST_STATUS.EXPENSE_SETTLED,
        actionBy: user.id,
        actionRole: user.role,
        comment: `Expense settled with receipts. ${notes || ''}`,
      }, { transaction: t });

      await t.commit();
      return { request: updated, wallet, ledger };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getDashboardStats(user) {
    if (user.role === 'Staff') {
      const requests = await requestRepository.findAll({ userId: user.id });
      const wallet = await walletRepository.findByUserId(user.id);

      let totalRequested = 0;
      let totalPending = 0;
      let totalPaid = 0;
      const categoryMap = {};

      requests.forEach(r => {
        const amt = parseFloat(r.approvedAmount || r.requestedAmount);
        totalRequested += amt;
        if (r.status === 'SUBMITTED' || r.status === 'CLARIFICATION_REQUESTED') totalPending += amt;
        if (r.status === 'WALLET_CREDITED' || r.status === 'EXPENSE_SETTLED') {
          totalPaid += amt;
          categoryMap[r.category] = (categoryMap[r.category] || 0) + amt;
        }
      });

      return {
        walletBalance: parseFloat(wallet.balance),
        totalRequested,
        totalPending,
        totalPaid,
        categoryChart: Object.keys(categoryMap).map(cat => ({ category: cat, amount: categoryMap[cat] })),
        recentRequests: requests.slice(0, 5),
      };
    }

    if (user.role === 'Principal') {
      const requests = await requestRepository.findAll();

      let pendingCount = 0;
      let approvedCount = 0;
      let rejectedCount = 0;

      requests.forEach(r => {
        if (r.status === 'SUBMITTED' || r.status === 'EXPIRED_RETURNED') pendingCount++;
        if (r.status.startsWith('APPROVED')) approvedCount++;
        if (r.status.startsWith('REJECTED')) rejectedCount++;
      });

      return {
        pendingRequestsCount: pendingCount,
        approvedRequestsCount: approvedCount,
        rejectedRequestsCount: rejectedCount,
        recentRequests: requests.slice(0, 10),
      };
    }

    if (user.role === 'Finance Head') {
      const pool = await cashPoolRepository.getPool();
      const transactions = await transactionRepository.findAll();
      const requests = await requestRepository.findAll();

      let totalDisbursed = 0;
      let pendingDisbursements = 0;

      requests.forEach(r => {
        const amt = parseFloat(r.approvedAmount || r.requestedAmount);
        if (r.status === 'CHEQUE_ISSUED' || r.status === 'WALLET_CREDITED' || r.status === 'EXPENSE_SETTLED') {
          totalDisbursed += amt;
        }
        if (r.status === 'APPROVED_PRINCIPAL' || r.status === 'PARTIAL_APPROVED_PRINCIPAL') {
          pendingDisbursements += amt;
        }
      });

      return {
        poolBalance: pool ? parseFloat(pool.balance) : 0.00,
        totalDisbursed,
        pendingDisbursements,
        transactions: transactions.slice(0, 10),
        recentRequests: requests.slice(0, 10),
      };
    }
  }

  async replenishPool(financeHeadId, { amount, description }) {
    const t = await sequelize.transaction();
    try {
      await cashPoolRepository.updateBalance(amount, 'Credit', t);

      const transaction = await transactionRepository.create({
        type: 'Credit',
        amount,
        description,
        performedBy: financeHeadId,
      }, t);

      await t.commit();
      return transaction;
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }
}

export default new RequestService();
