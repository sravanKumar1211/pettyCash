import { Op } from 'sequelize';
import { ExpenseEntry, User } from '../models/index.js';

class ExpenseRepository {
  async create(expenseData, dbTransaction = null) {
    return ExpenseEntry.create(expenseData, { transaction: dbTransaction });
  }

  async findById(id) {
    return ExpenseEntry.findByPk(id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'role'] },
      ],
    });
  }

  async findFiltered({
    userId,
    search = '',
    category = '',
    startDate = '',
    endDate = '',
    sortBy = 'expenseDate',
    order = 'DESC',
    page = 1,
    limit = 10,
  }) {
    const whereClause = {};

    if (userId) {
      whereClause.userId = userId;
    }

    if (category) {
      whereClause.category = category;
    }

    if (startDate || endDate) {
      whereClause.expenseDate = {};
      if (startDate) {
        whereClause.expenseDate[Op.gte] = startDate;
      }
      if (endDate) {
        whereClause.expenseDate[Op.lte] = endDate;
      }
    }

    if (search && search.trim() !== '') {
      const query = `%${search.trim()}%`;
      whereClause[Op.or] = [
        { title: { [Op.like]: query } },
        { vendor: { [Op.like]: query } },
      ];
    }

    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);
    const validSortFields = ['expenseDate', 'amount', 'title', 'createdAt'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'expenseDate';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { rows, count } = await ExpenseEntry.findAndCountAll({
      where: whereClause,
      include: [
        { model: User, as: 'user', attributes: ['id', 'name', 'email', 'role'] },
      ],
      order: [[sortField, sortOrder]],
      limit: parseInt(limit),
      offset,
    });

    const totalPages = Math.ceil(count / parseInt(limit)) || 1;

    return {
      expenses: rows,
      totalItems: count,
      totalPages,
      currentPage: parseInt(page),
      limit: parseInt(limit),
    };
  }
}

export default new ExpenseRepository();
