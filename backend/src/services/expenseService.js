import { sequelize, WalletLedger, SystemSetting } from '../models/index.js';
import expenseRepository from '../repositories/expenseRepository.js';
import walletRepository from '../repositories/walletRepository.js';
import storageService from './storageService.js';
import queueService from './queueService.js';
import cacheService from './cacheService.js';
import logger from '../utils/logger.js';

import { notifyAllWalletUpdate } from '../config/socket.js';

class ExpenseService {
  async createExpense(user, expenseData, files = {}) {
    const amount = parseFloat(expenseData.amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Expense amount must be positive.');
    }

    // 1. Verify Wallet Balance
    const wallet = await walletRepository.findByUserId(user.id);
    const currentBalance = parseFloat(wallet.balance);

    if (currentBalance < amount) {
      throw new Error(
        `Insufficient wallet balance (₹${currentBalance.toFixed(2)}) to cover this expense (₹${amount.toFixed(2)}).`
      );
    }

    // 2. Upload Document Attachments
    const uploadedUrls = [];
    const attachmentFiles = [...(files.attachments || []), ...(files['attachments[]'] || [])];

    for (let idx = 0; idx < attachmentFiles.length; idx++) {
      const file = attachmentFiles[idx];
      const folder = idx < 2 ? 'receipts' : 'expenses';
      const fileUrl = await storageService.uploadFile(file, folder);
      if (fileUrl) {
        uploadedUrls.push(fileUrl);
      }
    }

    const receiptUrl = uploadedUrls[0] || null;
    const invoiceUrl = uploadedUrls[1] || null;
    const supportingDocs = uploadedUrls.slice(2);

    // 3. Database Transaction: Debit Wallet & Create Expense Entry
    const t = await sequelize.transaction();
    try {
      const { wallet: updatedWallet, ledger } = await walletRepository.debitWallet({
        userId: user.id,
        amount,
        description: `Expense: ${expenseData.title} (${expenseData.vendor})`,
        requestId: expenseData.requestId || null,
        performedBy: user.id,
        dbTransaction: t,
      });

      const expense = await expenseRepository.create(
        {
          ...expenseData,
          userId: user.id,
          amount,
          receiptUrl: receiptUrl || expenseData.receiptUrl || null,
          invoiceUrl: invoiceUrl || expenseData.invoiceUrl || null,
          supportingDocs,
        },
        t
      );

      // 4. Amount-based Low Balance Alert Threshold (Default ₹5,000)
      const setting = await SystemSetting.findOne({
        where: { key: 'LOW_BALANCE_THRESHOLD_AMOUNT' },
        transaction: t,
      });
      const thresholdAmount =
        setting && !isNaN(parseFloat(setting.value)) ? parseFloat(setting.value) : 5000;
      const newBalance = parseFloat(updatedWallet.balance);
      const isLowBalance = newBalance <= thresholdAmount;

      await t.commit();
      await cacheService.invalidatePattern('report:*');
      notifyAllWalletUpdate({ walletBalance: newBalance });

      if (isLowBalance) {
        logger.warn(
          `⚠️ Amount-based Low Balance Alert triggered for User ${user.name} (${user.id}). Remaining: ₹${newBalance.toFixed(2)} / Threshold: ₹${thresholdAmount.toFixed(2)}`
        );
        await queueService.addNotificationJob('status-changed', {
          token: `mock-token-${user.id}`,
          title: '⚠️ Wallet Low Balance Alert',
          body: `Your wallet balance (₹${newBalance.toLocaleString('en-IN')}) is below the threshold of ₹${thresholdAmount.toLocaleString('en-IN')}. Please request a new allocation.`,
          data: { userId: user.id },
        });
      }

      return { expense, wallet: updatedWallet, isLowBalance };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  async getExpenses(user, queryParams) {
    // Staff see their own expenses, Principal and Finance can view all
    const userIdScope = user.role === 'Staff' ? user.id : queryParams.userId || null;
    return expenseRepository.findFiltered({
      ...queryParams,
      userId: userIdScope,
    });
  }

  async getExpenseStats(userId, userRole = 'Staff', queryParams = {}) {
    const isStaff = userRole === 'Staff';
    const targetUserId = isStaff ? userId : null;
    const { startDate, endDate } = queryParams;
    const { expenses } = await expenseRepository.findFiltered({
      userId: targetUserId,
      startDate,
      endDate,
      limit: 1000,
    });
    const wallet = await walletRepository.findByUserId(userId, userRole);

    const categoryTotals = {};
    let totalExpenseAmount = 0;

    expenses.forEach((e) => {
      const amt = parseFloat(e.amount);
      totalExpenseAmount += amt;
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + amt;
    });

    const creditEntries = await WalletLedger.findAll({
      where: isStaff ? { walletId: wallet.id, type: 'CREDIT' } : { type: 'CREDIT' },
    });
    const totalCredited = creditEntries.reduce((sum, entry) => sum + parseFloat(entry.amount), 0);
    const newBalance = parseFloat(wallet.balance);

    // Amount-based Low Balance Alert Threshold (Default ₹5,000)
    const setting = await SystemSetting.findOne({ where: { key: 'LOW_BALANCE_THRESHOLD_AMOUNT' } });
    const thresholdAmount =
      setting && !isNaN(parseFloat(setting.value)) ? parseFloat(setting.value) : 5000;
    const isLowBalance = newBalance <= thresholdAmount;

    return {
      walletBalance: newBalance,
      totalCredited,
      totalSpent: totalExpenseAmount,
      isLowBalance,
      lowBalanceThresholdAmount: thresholdAmount,
      categoryChart: Object.keys(categoryTotals).map((cat) => ({
        category: cat,
        amount: categoryTotals[cat],
      })),
      recentExpenses: expenses.slice(0, 10),
    };
  }
}

export default new ExpenseService();
