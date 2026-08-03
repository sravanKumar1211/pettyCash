import { Wallet, WalletLedger, User } from '../models/index.js';

class WalletRepository {
  async findByUserId(userId) {
    let wallet = await Wallet.findOne({ where: { userId } });
    if (!wallet) {
      wallet = await Wallet.create({ userId, balance: 0.00 });
    }
    return wallet;
  }

  async creditWallet({ userId, amount, description, requestId = null, chequeId = null, performedBy, dbTransaction = null }) {
    const wallet = await this.findByUserId(userId);
    const numAmount = parseFloat(amount);
    const newBalance = parseFloat(wallet.balance) + numAmount;

    await wallet.update({ balance: newBalance }, { transaction: dbTransaction });

    const ledger = await WalletLedger.create({
      walletId: wallet.id,
      userId,
      requestId,
      chequeId,
      type: 'CREDIT',
      amount: numAmount,
      balanceAfter: newBalance,
      description,
      performedBy,
    }, { transaction: dbTransaction });

    return { wallet, ledger };
  }

  async debitWallet({ userId, amount, description, requestId = null, performedBy, dbTransaction = null }) {
    const wallet = await this.findByUserId(userId);
    const numAmount = parseFloat(amount);

    if (parseFloat(wallet.balance) < numAmount) {
      throw new Error('Insufficient wallet balance to settle expense.');
    }

    const newBalance = parseFloat(wallet.balance) - numAmount;
    await wallet.update({ balance: newBalance }, { transaction: dbTransaction });

    const ledger = await WalletLedger.create({
      walletId: wallet.id,
      userId,
      requestId,
      type: 'DEBIT',
      amount: numAmount,
      balanceAfter: newBalance,
      description,
      performedBy,
    }, { transaction: dbTransaction });

    return { wallet, ledger };
  }

  async getLedger(userId) {
    const wallet = await this.findByUserId(userId);
    return WalletLedger.findAll({
      where: { walletId: wallet.id },
      include: [
        { model: User, as: 'performer', attributes: ['id', 'name', 'email', 'role'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }
}

export default new WalletRepository();
