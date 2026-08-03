import { CashPool } from '../models/index.js';

class CashPoolRepository {
  async getPool() {
    return CashPool.findOne();
  }

  async updateBalance(amount, type, dbTransaction = null) {
    const pool = await this.getPool();
    if (!pool) {
      throw new Error('Cash pool not initialized.');
    }

    let newBalance = parseFloat(pool.balance);
    if (type === 'Credit') {
      newBalance += parseFloat(amount);
    } else if (type === 'Debit') {
      if (newBalance < parseFloat(amount)) {
        throw new Error('Insufficient cash pool balance.');
      }
      newBalance -= parseFloat(amount);
    }

    await pool.update({ balance: newBalance }, { transaction: dbTransaction });
    return pool;
  }
}

export default new CashPoolRepository();
