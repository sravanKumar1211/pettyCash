import { Op } from 'sequelize';
import {
  User,
  Category,
  Holiday,
  SystemSetting,
  PettyCashRequest,
  RequestAuditLog,
  Wallet,
  sequelize,
} from '../models/index.js';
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
      where[Op.or] = [{ name: { [Op.like]: query } }, { email: { [Op.like]: query } }];
    }

    return User.findAll({
      where,
      include: [{ model: Wallet, as: 'wallet' }],
      order: [['createdAt', 'DESC']],
    });
  }

  async createUser(userData) {
    if (userData.role === 'Principal') {
      throw new Error('Cannot create a user with Principal role.');
    }
    const user = await User.create({
      ...userData,
      isVerified: true, // Admin created users default to verified
    });
    await Wallet.findOrCreate({
      where: { userId: user.id },
      defaults: { userId: user.id, balance: 0.0 },
    });
    return user;
  }

  async updateUserRole(id, role) {
    const user = await User.findByPk(id);
    if (!user) throw new Error('User not found');

    if (user.role === 'Principal') {
      throw new Error('Principal role cannot be modified.');
    }

    if (role === 'Principal') {
      throw new Error('Cannot assign Principal role to another user.');
    }

    if (!['Staff', 'Finance Head'].includes(role)) {
      throw new Error('Invalid role specified. Only Staff and Finance Head roles are allowed.');
    }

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
