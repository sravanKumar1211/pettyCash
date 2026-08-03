import { Op } from 'sequelize';
import { User, Category, Holiday, SystemSetting, PettyCashRequest, RequestAuditLog, Wallet, sequelize } from '../models/index.js';
import { REQUEST_STATUS } from '../utils/stateMachine.js';
import cacheService from './cacheService.js';
import logger from '../utils/logger.js';

class AdminService {
  // --- USER / STAFF MANAGEMENT ---
  async getUsers({ search = '', role = '', isVerified = '' }) {
    const where = {};
    if (role) where.role = role;
    if (isVerified !== '') where.isVerified = isVerified === 'true';

    if (search && search.trim() !== '') {
      const query = `%${search.trim()}%`;
      where[Op.or] = [
        { name: { [Op.like]: query } },
        { email: { [Op.like]: query } },
      ];
    }

    return User.findAll({
      where,
      include: [{ model: Wallet, as: 'wallet' }],
      order: [['createdAt', 'DESC']],
    });
  }

  async createUser(userData) {
    const user = await User.create({
      ...userData,
      isVerified: true, // Admin created users default to verified
    });
    await Wallet.findOrCreate({ where: { userId: user.id }, defaults: { userId: user.id, balance: 0.00 } });
    return user;
  }

  async updateUserRole(id, role) {
    const user = await User.findByPk(id);
    if (!user) throw new Error('User not found');
    await user.update({ role });
    return user;
  }

  async toggleUserVerification(id) {
    const user = await User.findByPk(id);
    if (!user) throw new Error('User not found');
    await user.update({ isVerified: !user.isVerified });
    return user;
  }

  // --- CATEGORY CRUD ---
  async getCategories() {
    return Category.findAll({ order: [['name', 'ASC']] });
  }

  async createCategory(data) {
    const category = await Category.create(data);
    await cacheService.invalidatePattern('report:*');
    return category;
  }

  async updateCategory(id, data) {
    const category = await Category.findByPk(id);
    if (!category) throw new Error('Category not found');
    await category.update(data);
    await cacheService.invalidatePattern('report:*');
    return category;
  }

  async deleteCategory(id) {
    const category = await Category.findByPk(id);
    if (!category) throw new Error('Category not found');
    await category.destroy();
    await cacheService.invalidatePattern('report:*');
  }

  // --- HOLIDAY CALENDAR CRUD ---
  async getHolidays() {
    return Holiday.findAll({ order: [['holidayDate', 'ASC']] });
  }

  async createHoliday(data) {
    const holiday = await Holiday.create(data);
    return holiday;
  }

  async deleteHoliday(id) {
    const holiday = await Holiday.findByPk(id);
    if (!holiday) throw new Error('Holiday not found');
    await holiday.destroy();
  }

  // --- SYSTEM SETTINGS ---
  async getSettings() {
    return SystemSetting.findAll({ order: [['key', 'ASC']] });
  }

  async updateSettings(settingsList) {
    for (const item of settingsList) {
      await SystemSetting.update({ value: item.value }, { where: { key: item.key } });
    }
    return this.getSettings();
  }

  // --- BULK ACTIONS ---
  async executeBulkAction(performerUser, { action, requestIds, comment }) {
    if (!requestIds || !Array.isArray(requestIds) || requestIds.length === 0) {
      throw new Error('No request IDs provided for bulk action.');
    }

    const results = [];
    const t = await sequelize.transaction();

    try {
      for (const reqId of requestIds) {
        const req = await PettyCashRequest.findByPk(reqId, { transaction: t });
        if (!req) continue;

        if (action === 'APPROVE') {
          let nextStatus = '';
          if (performerUser.role === 'Principal') nextStatus = REQUEST_STATUS.APPROVED_PRINCIPAL;
          if (performerUser.role === 'Finance Head') nextStatus = REQUEST_STATUS.APPROVED_FINANCE;

          if (nextStatus) {
            await req.update({
              status: nextStatus,
              approvedAmount: req.approvedAmount || req.requestedAmount,
              ...(performerUser.role === 'Principal' ? { principalId: performerUser.id, principalActionDate: new Date() } : {}),
              ...(performerUser.role === 'Finance Head' ? { financeId: performerUser.id, financeActionDate: new Date() } : {}),
            }, { transaction: t });

            await RequestAuditLog.create({
              requestId: req.id,
              fromStatus: req.status,
              toStatus: nextStatus,
              actionBy: performerUser.id,
              actionRole: performerUser.role,
              comment: comment || 'Bulk approval executed',
              approvedAmount: req.approvedAmount || req.requestedAmount,
            }, { transaction: t });

            results.push({ id: req.id, status: 'SUCCESS', newStatus: nextStatus });
          }
        } else if (action === 'REJECT') {
          let nextStatus = '';
          if (performerUser.role === 'Principal') nextStatus = REQUEST_STATUS.REJECTED_PRINCIPAL;
          if (performerUser.role === 'Finance Head') nextStatus = REQUEST_STATUS.REJECTED_FINANCE;

          if (nextStatus) {
            await req.update({ status: nextStatus }, { transaction: t });

            await RequestAuditLog.create({
              requestId: req.id,
              fromStatus: req.status,
              toStatus: nextStatus,
              actionBy: performerUser.id,
              actionRole: performerUser.role,
              comment: comment || 'Bulk rejection executed',
            }, { transaction: t });

            results.push({ id: req.id, status: 'SUCCESS', newStatus: nextStatus });
          }
        }
      }

      await t.commit();
      await cacheService.invalidatePattern('report:*');
      return results;
    } catch (err) {
      await t.rollback();
      throw err;
    }
  }

  // --- GLOBAL AUDIT LOGS ---
  async getAuditLogs({ search = '', role = '', page = 1, limit = 15 }) {
    const where = {};
    if (role) where.actionRole = role;

    if (search && search.trim() !== '') {
      where[Op.or] = [
        { comment: { [Op.like]: `%${search.trim()}%` } },
        { toStatus: { [Op.like]: `%${search.trim()}%` } },
      ];
    }

    const offset = (Math.max(1, parseInt(page)) - 1) * parseInt(limit);

    const { rows, count } = await RequestAuditLog.findAndCountAll({
      where,
      include: [{ model: User, as: 'actor', attributes: ['id', 'name', 'email', 'role'] }],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset,
    });

    return {
      logs: rows,
      totalItems: count,
      totalPages: Math.ceil(count / parseInt(limit)) || 1,
      currentPage: parseInt(page),
    };
  }
}

export default new AdminService();
