import { Transaction, User } from '../models/index.js';

class TransactionRepository {
  async create(transactionData, transaction = null) {
    return Transaction.create(transactionData, { transaction });
  }

  async findAll() {
    return Transaction.findAll({
      include: [
        { model: User, as: 'performer', attributes: ['id', 'name', 'email', 'role'] }
      ],
      order: [['createdAt', 'DESC']],
    });
  }
}

export default new TransactionRepository();
