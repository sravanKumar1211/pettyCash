import { Op } from 'sequelize';
import {
  sequelize,
  PettyCashRequest,
  RequestAuditLog,
  Cheque,
  User,
  Notification,
  ExpenseEntry,
} from '../models/index.js';
import requestRepository from '../repositories/requestRepository.js';
import transactionRepository from '../repositories/transactionRepository.js';
import walletRepository from '../repositories/walletRepository.js';
import cacheService from './cacheService.js';
import queueService from './queueService.js';
import { notifyAllWalletUpdate } from '../config/socket.js';
import { REQUEST_STATUS, validateStateTransition } from '../utils/stateMachine.js';
import checkFinanceExpirations from '../workers/financeExpiryWorker.js';

class RequestService {
  async createRequest(userId, requestData, ipAddress = null) {
    const t = await sequelize.transaction();
    try {
      const requestedAmount = parseFloat(requestData.amount);
      const request = await PettyCashRequest.create(
        {
          ...requestData,
          userId,
          requestedAmount,
          approvedAmount: null,
          priority: requestData.priority || 'Medium',
          difference: 0.0,
          status: REQUEST_STATUS.SUBMITTED,
        },
        { transaction: t }
      );

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: null,
          toStatus: REQUEST_STATUS.SUBMITTED,
          actionBy: userId,
          actionRole: 'Staff',
          comment: 'Initial cash request submission.',
          approvedAmount: null,
          newValue: {
            title: request.title,
            description: request.description,
            requestedAmount,
            priority: request.priority,
          },
          ipAddress,
        },
        { transaction: t }
      );

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }
      return request;
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async getRequests(user) {
    try {
      await checkFinanceExpirations();
    } catch (err) {
      // Ignore background check failure
    }

    if (user.role === 'Staff') {
      return requestRepository.findAll({ userId: user.id });
    }

    // REQUIREMENT 3: Finance Head must NEVER see any request until Principal clicks Approve
    if (user.role === 'Finance Head') {
      const all = await requestRepository.findAll();
      const financeAllowedStatuses = [
        'APPROVED_PRINCIPAL',
        'PARTIAL_APPROVED_PRINCIPAL',
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'REJECTED_FINANCE',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
      ];
      return all.filter((r) => financeAllowedStatuses.includes(r.status));
    }

    return requestRepository.findAll();
  }

  async getRequestById(id, user = null) {
    try {
      await checkFinanceExpirations();
    } catch (err) {
      // Ignore background check failure
    }

    const request = await requestRepository.findById(id);
    if (!request) return null;

    // REQUIREMENT 3: Finance Head access guard before Principal approval
    if (user && user.role === 'Finance Head') {
      const financeAllowedStatuses = [
        'APPROVED_PRINCIPAL',
        'PARTIAL_APPROVED_PRINCIPAL',
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'REJECTED_FINANCE',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
      ];
      if (!financeAllowedStatuses.includes(request.status)) {
        throw new Error('Request is awaiting Principal approval.');
      }
    }

    return request;
  }

  // REQUIREMENT 2: Principal Edit workflow (remains Pending Principal Approval, NO approval, NO status change, NO forwarding to Finance)
  async principalEdit(principalUser, requestId, editData, ipAddress = null) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (
      request.status !== REQUEST_STATUS.SUBMITTED &&
      request.status !== REQUEST_STATUS.EXPIRED_RETURNED &&
      request.status !== REQUEST_STATUS.CLARIFICATION_REQUESTED
    ) {
      throw new Error('This request has already been processed.');
    }

    const t = await sequelize.transaction();
    try {
      const oldValue = {
        title: request.title,
        description: request.description,
        requestedAmount: request.requestedAmount,
        principalRecommendedAmount: request.principalRecommendedAmount,
        priority: request.priority,
        principalComment: request.principalComment,
      };

      const fieldChanges = [];
      const changeSummaries = [];

      if (editData.title && editData.title !== request.title) {
        fieldChanges.push('Purpose');
        changeSummaries.push(`Purpose: "${request.title}" → "${editData.title}"`);
      }
      if (editData.description && editData.description !== request.description) {
        fieldChanges.push('Description');
        changeSummaries.push(`Description: "${request.description}" → "${editData.description}"`);
      }
      if (
        editData.requestedAmount &&
        parseFloat(editData.requestedAmount) !==
          parseFloat(request.principalRecommendedAmount || request.requestedAmount)
      ) {
        fieldChanges.push('Principal Recommended Amount');
        changeSummaries.push(
          `Principal Recommended Amount: ₹${parseFloat(request.principalRecommendedAmount || request.requestedAmount).toLocaleString('en-IN')} → ₹${parseFloat(editData.requestedAmount).toLocaleString('en-IN')}`
        );
      }
      if (editData.priority && editData.priority !== request.priority) {
        fieldChanges.push('Priority');
        changeSummaries.push(`Priority: ${request.priority || 'Medium'} → ${editData.priority}`);
      }
      if (editData.comment && editData.comment !== request.principalComment) {
        fieldChanges.push('Remarks');
        changeSummaries.push(
          `Remarks: "${request.principalComment || 'None'}" → "${editData.comment}"`
        );
      }

      const newRecommendedAmount = editData.requestedAmount
        ? parseFloat(editData.requestedAmount)
        : request.principalRecommendedAmount;

      // Keep original requestedAmount UNMUTATED
      const updateData = {
        title: editData.title || request.title,
        description: editData.description || request.description,
        principalRecommendedAmount: newRecommendedAmount,
        priority: editData.priority || request.priority,
        principalId: principalUser.id,
        principalComment: editData.comment || request.principalComment,
        principalActionDate: new Date(),
      };

      const updated = await request.update(updateData, { transaction: t });

      const newValue = {
        title: updated.title,
        description: updated.description,
        requestedAmount: updated.requestedAmount,
        principalRecommendedAmount: updated.principalRecommendedAmount,
        priority: updated.priority,
        principalComment: updated.principalComment,
      };

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: request.status,
          toStatus: request.status, // Stays in Pending Principal Approval
          actionBy: principalUser.id,
          actionRole: 'Principal',
          comment: editData.comment
            ? `Principal Edit: ${editData.comment}`
            : `Principal modified fields: ${fieldChanges.join(', ')}`,
          approvedAmount: null,
          oldValue,
          newValue,
          ipAddress,
        },
        { transaction: t }
      );

      // Notify Staff with title: "Your request has been modified by the Principal."
      const changeDetailsText =
        changeSummaries.length > 0 ? changeSummaries.join('\n') : 'Details modified by Principal.';
      const remarksPart = editData.comment ? `\nRemarks: "${editData.comment}"` : '';

      await Notification.create(
        {
          userId: request.userId,
          title: 'Your request has been modified by the Principal.',
          message: `Your petty cash request "${request.title}" has been modified by the Principal.\n\nModified details:\n${changeDetailsText}${remarksPart}`,
          type: 'WORKFLOW',
          metadata: { requestId: request.id, modifiedFields: fieldChanges, oldValue, newValue },
        },
        { transaction: t }
      );

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }

      await queueService.addNotificationJob('status-changed', {
        token: `mock-token-${request.userId}`,
        title: 'Your request has been modified by the Principal.',
        body: `Your petty cash request "${updated.title}" was modified by the Principal.`,
        data: { requestId: request.id },
      });

      return updated;
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async principalReview(
    principalUser,
    requestId,
    { status, approvedAmount, comment, clarificationQuestion },
    ipAddress = null
  ) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (
      [
        'APPROVED_PRINCIPAL',
        'PARTIAL_APPROVED_PRINCIPAL',
        'REJECTED_PRINCIPAL',
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'REJECTED_FINANCE',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
      ].includes(request.status)
    ) {
      throw new Error('This request has already been processed.');
    }

    validateStateTransition(request.status, status);

    const t = await sequelize.transaction();
    try {
      const oldValue = {
        status: request.status,
        approvedAmount: request.approvedAmount,
        principalComment: request.principalComment,
      };
      const finalAmount = approvedAmount
        ? parseFloat(approvedAmount)
        : parseFloat(request.principalRecommendedAmount || request.requestedAmount);

      const updateData = {
        status,
        principalId: principalUser.id,
        principalComment: comment || null,
        principalActionDate: new Date(),
        principalRecommendedAmount:
          request.principalRecommendedAmount ||
          (approvedAmount ? parseFloat(approvedAmount) : null),
        approvedAmount: finalAmount,
      };

      if (status === REQUEST_STATUS.CLARIFICATION_REQUESTED) {
        if (!clarificationQuestion) throw new Error('Clarification question is required.');
        updateData.clarificationQuestion = clarificationQuestion;
      }

      const updated = await request.update(updateData, { transaction: t });

      const newValue = {
        status: updated.status,
        approvedAmount: updated.approvedAmount,
        principalComment: updated.principalComment,
      };

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: request.status,
          toStatus: status,
          actionBy: principalUser.id,
          actionRole: 'Principal',
          comment: comment || clarificationQuestion || null,
          approvedAmount: finalAmount,
          oldValue,
          newValue,
          ipAddress,
        },
        { transaction: t }
      );

      // Notifications logic: Send to Finance Head ONLY after Principal Approval
      if (
        status === REQUEST_STATUS.APPROVED_PRINCIPAL ||
        status === REQUEST_STATUS.PARTIAL_APPROVED_PRINCIPAL
      ) {
        const financeUsers = await User.findAll({ where: { role: 'Finance Head' } });
        for (const fUser of financeUsers) {
          await Notification.create(
            {
              userId: fUser.id,
              title: 'Petty Cash Request Awaiting Approval',
              message: 'A new petty cash request is awaiting your approval.',
              type: 'WORKFLOW',
              metadata: { requestId: request.id },
            },
            { transaction: t }
          );
        }

        await Notification.create(
          {
            userId: request.userId,
            title: 'Request Approved by Principal',
            message: `Your petty cash request "${request.title}" was approved by the Principal and forwarded to Finance.`,
            type: 'WORKFLOW',
            metadata: { requestId: request.id },
          },
          { transaction: t }
        );
      } else if (status === REQUEST_STATUS.REJECTED_PRINCIPAL) {
        await Notification.create(
          {
            userId: request.userId,
            title: 'Request Rejected by Principal',
            message: `Your petty cash request "${request.title}" was rejected by the Principal. Remarks: ${comment || 'None'}`,
            type: 'WORKFLOW',
            metadata: { requestId: request.id },
          },
          { transaction: t }
        );
      }

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }

      await queueService.addNotificationJob('status-changed', {
        token: `mock-token-${request.userId}`,
        title: 'Principal Review Update',
        body: `Your request "${request.title}" status is now ${status}.`,
        data: { requestId: request.id },
      });

      return updated;
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async financeEdit(financeUser, requestId, editData, ipAddress = null) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (
      !['APPROVED_PRINCIPAL', 'PARTIAL_APPROVED_PRINCIPAL', 'EXPIRED_RETURNED'].includes(
        request.status
      )
    ) {
      throw new Error('This request has already been processed.');
    }

    const t = await sequelize.transaction();
    try {
      const oldAmount = parseFloat(request.approvedAmount || request.requestedAmount);
      const newApprovedAmount = parseFloat(editData.approvedAmount);
      const diff = parseFloat(request.requestedAmount) - newApprovedAmount;

      const oldValue = {
        approvedAmount: request.approvedAmount,
        difference: request.difference,
        financeComment: request.financeComment,
      };

      const updateData = {
        approvedAmount: newApprovedAmount,
        difference: diff,
        financeId: financeUser.id,
        financeComment: editData.comment || request.financeComment,
      };

      const updated = await request.update(updateData, { transaction: t });

      const newValue = {
        approvedAmount: updated.approvedAmount,
        difference: updated.difference,
        financeComment: updated.financeComment,
      };

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: request.status,
          toStatus: request.status,
          actionBy: financeUser.id,
          actionRole: 'Finance Head',
          comment: editData.comment
            ? `Finance Edit: ${editData.comment}`
            : `Finance updated approved amount from ₹${oldAmount.toLocaleString('en-IN')} to ₹${newApprovedAmount.toLocaleString('en-IN')}`,
          approvedAmount: newApprovedAmount,
          oldValue,
          newValue,
          ipAddress,
        },
        { transaction: t }
      );

      await Notification.create(
        {
          userId: request.userId,
          title: 'Approved Amount Modified',
          message: `Finance has modified the approved amount for your request "${request.title}" from ₹${oldAmount.toLocaleString('en-IN')} to ₹${newApprovedAmount.toLocaleString('en-IN')}.`,
          type: 'WORKFLOW',
          metadata: { requestId: request.id },
        },
        { transaction: t }
      );

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }
      return updated;
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async financeReview(
    financeUser,
    requestId,
    { status, approvedAmount, comment, clarificationQuestion },
    ipAddress = null
  ) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (
      [
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'REJECTED_FINANCE',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
      ].includes(request.status)
    ) {
      throw new Error('This request has already been processed.');
    }

    validateStateTransition(request.status, status);

    const t = await sequelize.transaction();
    try {
      const oldValue = {
        status: request.status,
        approvedAmount: request.approvedAmount,
        difference: request.difference,
        financeComment: request.financeComment,
      };
      const requestedAmt = parseFloat(request.requestedAmount);
      let finalAmount = approvedAmount
        ? parseFloat(approvedAmount)
        : parseFloat(
            request.approvedAmount || request.principalRecommendedAmount || request.requestedAmount
          );

      let targetStatus = status;
      if (status === REQUEST_STATUS.APPROVED_FINANCE && finalAmount < requestedAmt) {
        targetStatus = REQUEST_STATUS.PARTIAL_APPROVED_FINANCE;
      }

      const diff = requestedAmt - finalAmount;

      const updateData = {
        status: targetStatus,
        financeId: financeUser.id,
        financeComment: comment || null,
        financeActionDate: new Date(),
        approvedAmount: finalAmount,
        difference: diff,
      };

      if (targetStatus === REQUEST_STATUS.CLARIFICATION_REQUESTED) {
        if (!clarificationQuestion) throw new Error('Clarification question is required.');
        updateData.clarificationQuestion = clarificationQuestion;
      }

      const updated = await request.update(updateData, { transaction: t });

      const newValue = {
        status: updated.status,
        approvedAmount: updated.approvedAmount,
        difference: updated.difference,
        financeComment: updated.financeComment,
      };

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: request.status,
          toStatus: targetStatus,
          actionBy: financeUser.id,
          actionRole: 'Finance Head',
          comment: comment || clarificationQuestion || null,
          approvedAmount: finalAmount,
          oldValue,
          newValue,
          ipAddress,
        },
        { transaction: t }
      );

      if (
        targetStatus === REQUEST_STATUS.APPROVED_FINANCE ||
        targetStatus === REQUEST_STATUS.PARTIAL_APPROVED_FINANCE
      ) {
        const principalId = request.principalId;
        const notifyPrincipalIds = new Set();
        if (principalId) notifyPrincipalIds.add(principalId);
        const principals = await User.findAll({ where: { role: 'Principal' } });
        principals.forEach((p) => notifyPrincipalIds.add(p.id));

        for (const pId of notifyPrincipalIds) {
          await Notification.create(
            {
              userId: pId,
              title: 'Request Approved by Finance',
              message: `Petty cash request "${request.title}" was approved by Finance for ₹${finalAmount.toLocaleString('en-IN')}. Awaiting Cheque Issuance.`,
              type: 'WORKFLOW',
              metadata: { requestId: request.id },
            },
            { transaction: t }
          );
        }

        await Notification.create(
          {
            userId: request.userId,
            title: 'Request Approved by Finance',
            message: `Your petty cash request "${request.title}" was approved by Finance for ₹${finalAmount.toLocaleString('en-IN')}.`,
            type: 'WORKFLOW',
            metadata: { requestId: request.id },
          },
          { transaction: t }
        );
      } else if (targetStatus === REQUEST_STATUS.REJECTED_FINANCE) {
        await Notification.create(
          {
            userId: request.userId,
            title: 'Request Rejected by Finance',
            message: `Finance rejected your petty cash request "${request.title}". Remarks: ${comment || 'None'}`,
            type: 'WORKFLOW',
            metadata: { requestId: request.id },
          },
          { transaction: t }
        );
      }

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }

      await queueService.addNotificationJob('status-changed', {
        token: `mock-token-${request.userId}`,
        title: 'Finance Review Update',
        body: `Your request "${request.title}" status is now ${targetStatus}.`,
        data: { requestId: request.id },
      });

      return updated;
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async respondClarification(user, requestId, { clarificationAnswer }, ipAddress = null) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (request.status !== REQUEST_STATUS.CLARIFICATION_REQUESTED) {
      throw new Error('Request is not currently awaiting clarification.');
    }

    validateStateTransition(request.status, REQUEST_STATUS.SUBMITTED);

    const t = await sequelize.transaction();
    try {
      const oldValue = { status: request.status, clarificationAnswer: request.clarificationAnswer };

      const updated = await request.update(
        {
          status: REQUEST_STATUS.SUBMITTED,
          clarificationAnswer,
        },
        { transaction: t }
      );

      const newValue = { status: updated.status, clarificationAnswer: updated.clarificationAnswer };

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: REQUEST_STATUS.CLARIFICATION_REQUESTED,
          toStatus: REQUEST_STATUS.SUBMITTED,
          actionBy: user.id,
          actionRole: user.role,
          comment: `Staff Clarification Answer: ${clarificationAnswer}`,
          oldValue,
          newValue,
          ipAddress,
        },
        { transaction: t }
      );

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }
      return updated;
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async issueCheque(
    user,
    requestId,
    { chequeNumber, bankName, issueDate, amount, remarks },
    ipAddress = null
  ) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (
      request.status !== REQUEST_STATUS.APPROVED_FINANCE &&
      request.status !== REQUEST_STATUS.PARTIAL_APPROVED_FINANCE
    ) {
      throw new Error('Cheque can only be issued after Finance approval.');
    }

    validateStateTransition(request.status, REQUEST_STATUS.CHEQUE_ISSUED);

    const t = await sequelize.transaction();
    try {
      const chequeAmount = amount ? parseFloat(amount) : parseFloat(request.approvedAmount);
      const oldValue = { status: request.status, approvedAmount: request.approvedAmount };

      // Log transaction
      await transactionRepository.create(
        {
          requestId: request.id,
          type: 'Debit',
          amount: chequeAmount,
          description: `Cheque Issued (#${chequeNumber}) for: ${request.title}`,
          performedBy: user.id,
        },
        t
      );

      // Create Cheque record
      const cheque = await Cheque.create(
        {
          requestId: request.id,
          chequeNumber,
          bankName,
          issueDate: issueDate || new Date(),
          amount: chequeAmount,
          issuedBy: user.id,
          status: 'CLEARED',
        },
        { transaction: t }
      );

      // Update request to CHEQUE_ISSUED
      await request.update(
        {
          status: REQUEST_STATUS.CHEQUE_ISSUED,
          approvedAmount: chequeAmount,
        },
        { transaction: t }
      );

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: oldValue.status,
          toStatus: REQUEST_STATUS.CHEQUE_ISSUED,
          actionBy: user.id,
          actionRole: user.role,
          comment: `Cheque #${chequeNumber} issued (${bankName}) for ₹${chequeAmount.toLocaleString('en-IN')}. ${remarks || ''}`,
          approvedAmount: chequeAmount,
          oldValue,
          newValue: {
            status: REQUEST_STATUS.CHEQUE_ISSUED,
            chequeNumber,
            bankName,
            amount: chequeAmount,
          },
          ipAddress,
        },
        { transaction: t }
      );

      // Credit Staff Wallet immediately after Cheque Issuance
      const { wallet, ledger } = await walletRepository.creditWallet({
        userId: request.userId,
        amount: chequeAmount,
        description: `Wallet Credited via Cheque #${chequeNumber} for: ${request.title}`,
        requestId: request.id,
        chequeId: cheque.id,
        referenceNumber: `REF-${chequeNumber}`,
        chequeNumber,
        performedBy: user.id,
        dbTransaction: t,
      });

      const updated = await request.update(
        {
          status: REQUEST_STATUS.WALLET_CREDITED,
        },
        { transaction: t }
      );

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: REQUEST_STATUS.CHEQUE_ISSUED,
          toStatus: REQUEST_STATUS.WALLET_CREDITED,
          actionBy: user.id,
          actionRole: user.role,
          comment: `Wallet credited with ₹${chequeAmount.toLocaleString('en-IN')}. New Balance: ₹${wallet.balance.toLocaleString('en-IN')}`,
          approvedAmount: chequeAmount,
          oldValue: { status: REQUEST_STATUS.CHEQUE_ISSUED },
          newValue: { status: REQUEST_STATUS.WALLET_CREDITED, walletBalance: wallet.balance },
          ipAddress,
        },
        { transaction: t }
      );

      await Notification.create(
        {
          userId: request.userId,
          title: 'Cheque Issued & Wallet Credited',
          message: `Cheque #${chequeNumber} for ₹${chequeAmount.toLocaleString('en-IN')} was issued and credited to your wallet. Current Balance: ₹${wallet.balance.toLocaleString('en-IN')}.`,
          type: 'WALLET',
          metadata: { requestId: request.id, chequeNumber, ledgerId: ledger.id },
        },
        { transaction: t }
      );

      await t.commit();
      notifyAllWalletUpdate({ walletBalance: wallet.balance });
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }
      return { request: updated, cheque, wallet, ledger };
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async creditWallet(user, requestId, ipAddress = null) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    if (request.status !== REQUEST_STATUS.CHEQUE_ISSUED) {
      throw new Error('Wallet credit requires request in CHEQUE_ISSUED status.');
    }

    validateStateTransition(request.status, REQUEST_STATUS.WALLET_CREDITED);

    const t = await sequelize.transaction();
    try {
      const cheque = await Cheque.findOne({ where: { requestId: request.id } });
      if (cheque) {
        await cheque.update({ status: 'CLEARED' }, { transaction: t });
      }

      const { wallet, ledger } = await walletRepository.creditWallet({
        userId: request.userId,
        amount: request.approvedAmount,
        description: `Wallet Credited via Cheque for: ${request.title}`,
        requestId: request.id,
        chequeId: cheque ? cheque.id : null,
        referenceNumber: cheque ? `REF-${cheque.chequeNumber}` : `REF-${Date.now()}`,
        chequeNumber: cheque ? cheque.chequeNumber : null,
        performedBy: user.id,
        dbTransaction: t,
      });

      const updated = await request.update(
        {
          status: REQUEST_STATUS.WALLET_CREDITED,
        },
        { transaction: t }
      );

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: request.status,
          toStatus: REQUEST_STATUS.WALLET_CREDITED,
          actionBy: user.id,
          actionRole: user.role,
          comment: `Wallet credited with ₹${request.approvedAmount}. New Balance: ₹${wallet.balance}`,
          oldValue: { status: request.status },
          newValue: { status: REQUEST_STATUS.WALLET_CREDITED, walletBalance: wallet.balance },
          ipAddress,
        },
        { transaction: t }
      );

      await Notification.create(
        {
          userId: request.userId,
          title: 'Wallet Credited',
          message: `Your wallet has been credited with ₹${request.approvedAmount}. Current Balance: ₹${wallet.balance}.`,
          type: 'WALLET',
          metadata: { requestId: request.id },
        },
        { transaction: t }
      );

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }
      return { request: updated, wallet, ledger };
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async settleExpense(user, requestId, { receiptUrl, notes }, ipAddress = null) {
    const request = await requestRepository.findById(requestId);
    if (!request) throw new Error('Petty cash request not found');

    validateStateTransition(request.status, REQUEST_STATUS.EXPENSE_SETTLED);

    const t = await sequelize.transaction();
    try {
      const { wallet, ledger } = await walletRepository.debitWallet({
        userId: request.userId,
        amount: request.approvedAmount,
        description: `Expense Settled: ${request.title}`,
        requestId: request.id,
        performedBy: user.id,
        dbTransaction: t,
      });

      const updated = await request.update(
        {
          status: REQUEST_STATUS.EXPENSE_SETTLED,
          receiptUrl: receiptUrl || request.receiptUrl,
        },
        { transaction: t }
      );

      await RequestAuditLog.create(
        {
          requestId: request.id,
          fromStatus: request.status,
          toStatus: REQUEST_STATUS.EXPENSE_SETTLED,
          actionBy: user.id,
          actionRole: user.role,
          comment: `Expense settled with receipts. ${notes || ''}`,
          oldValue: { status: request.status },
          newValue: { status: REQUEST_STATUS.EXPENSE_SETTLED, receiptUrl: updated.receiptUrl },
          ipAddress,
        },
        { transaction: t }
      );

      await Notification.create(
        {
          userId: request.userId,
          title: 'Expense Settled',
          message: `Your expense "${request.title}" has been settled.`,
          type: 'EXPENSE',
          metadata: { requestId: request.id },
        },
        { transaction: t }
      );

      await t.commit();
      try {
        await cacheService.invalidatePattern('report:*');
      } catch (e) {
        // Ignore cache invalidation failure
      }
      return { request: updated, wallet, ledger };
    } catch (error) {
      if (t && !t.finished) await t.rollback();
      throw error;
    }
  }

  async getDashboardStats(user, queryParams = {}) {
    if (user.role === 'Staff') {
      const { startDate, endDate } = queryParams;
      let start = startDate ? new Date(`${startDate}T00:00:00.000Z`) : null;
      let end = endDate ? new Date(`${endDate}T23:59:59.999Z`) : null;

      const requests = await requestRepository.findAll({ userId: user.id });
      const wallet = await walletRepository.findByUserId(user.id);

      const expenseWhere = { userId: user.id };
      if (startDate && endDate) {
        expenseWhere.expenseDate = { [Op.between]: [startDate, endDate] };
      }
      const expenses = await ExpenseEntry.findAll({ where: expenseWhere });

      let totalRequested = 0;
      let totalPending = 0;
      let totalPaid = 0;
      let totalSpent = 0;
      const categoryMap = {};

      expenses.forEach((e) => {
        totalSpent += parseFloat(e.amount || 0);
      });

      const filteredRequests = requests.filter((r) => {
        if (!start || !end) return true;
        const createdAt = new Date(r.createdAt);
        return createdAt >= start && createdAt <= end;
      });

      filteredRequests.forEach((r) => {
        const reqAmt = parseFloat(r.requestedAmount || 0);
        const appAmt = parseFloat(r.approvedAmount || r.requestedAmount || 0);
        totalRequested += reqAmt;
        if (r.status === 'SUBMITTED' || r.status === 'CLARIFICATION_REQUESTED')
          totalPending += reqAmt;
        if (
          [
            'WALLET_CREDITED',
            'EXPENSE_SETTLED',
            'APPROVED_FINANCE',
            'PARTIAL_APPROVED_FINANCE',
          ].includes(r.status) &&
          r.approvedAmount != null
        ) {
          totalPaid += appAmt;
          categoryMap[r.category] = (categoryMap[r.category] || 0) + appAmt;
        }
      });

      return {
        walletBalance: parseFloat(wallet.balance),
        totalRequested,
        totalRequestsCount: filteredRequests.length,
        totalPending,
        totalPaid,
        totalSpent,
        categoryChart: Object.keys(categoryMap).map((cat) => ({
          category: cat,
          amount: categoryMap[cat],
        })),
        recentRequests: filteredRequests.slice(0, 5),
      };
    }

    if (user.role === 'Principal') {
      const requests = await requestRepository.findAll();

      let pendingCount = 0;
      let approvedCount = 0;
      let rejectedCount = 0;

      requests.forEach((r) => {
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

    // REQUIREMENT 3: Finance Head Stats (ONLY requests approved by Principal, NO Cash Pool)
    if (user.role === 'Finance Head') {
      const transactions = await transactionRepository.findAll();
      const allRequests = await requestRepository.findAll();
      const financeAllowedStatuses = [
        'APPROVED_PRINCIPAL',
        'PARTIAL_APPROVED_PRINCIPAL',
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'REJECTED_FINANCE',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
      ];
      const requests = allRequests.filter((r) => financeAllowedStatuses.includes(r.status));

      let totalDisbursed = 0;
      let pendingDisbursements = 0;

      requests.forEach((r) => {
        const amt = parseFloat(r.approvedAmount || r.requestedAmount);
        if (
          r.status === 'CHEQUE_ISSUED' ||
          r.status === 'WALLET_CREDITED' ||
          r.status === 'EXPENSE_SETTLED'
        ) {
          totalDisbursed += amt;
        }
        if (r.status === 'APPROVED_PRINCIPAL' || r.status === 'PARTIAL_APPROVED_PRINCIPAL') {
          pendingDisbursements += amt;
        }
      });

      return {
        totalDisbursed,
        pendingDisbursements,
        transactions: transactions.slice(0, 10),
        recentRequests: requests.slice(0, 10),
      };
    }
  }
}

export default new RequestService();
