import { sequelize, User, CashPool, Wallet, Category, SystemSetting } from '../models/index.js';
import logger from '../utils/logger.js';

const initializeDatabase = async () => {
  try {
    logger.info('🔄 Syncing database tables...');
    await sequelize.sync({ alter: true });
    logger.info('✅ Database schema synced.');

    // Seed default cash pool if not present
    const poolCount = await CashPool.count();
    if (poolCount === 0) {
      await CashPool.create({
        balance: 10000.00,
      });
      logger.info('💰 Default Cash Pool seeded with $10,000.00');
    }

    // Seed default Principal user
    const principalEmail = 'principal@pettycash.com';
    let principal = await User.findOne({ where: { email: principalEmail } });
    if (!principal) {
      principal = await User.create({
        name: 'Principal Administrator',
        email: principalEmail,
        password: 'Principal123!',
        role: 'Principal',
        isVerified: true,
      });
      logger.info(`👤 Seeded default Principal user: ${principalEmail}`);
    }
    await Wallet.findOrCreate({ where: { userId: principal.id }, defaults: { userId: principal.id, balance: 0.00 } });

    // Seed default Finance Head user
    const financeEmail = 'finance@pettycash.com';
    let finance = await User.findOne({ where: { email: financeEmail } });
    if (!finance) {
      finance = await User.create({
        name: 'Finance Manager',
        email: financeEmail,
        password: 'Finance123!',
        role: 'Finance Head',
        isVerified: true,
      });
      logger.info(`👤 Seeded default Finance Head user: ${financeEmail}`);
    }
    await Wallet.findOrCreate({ where: { userId: finance.id }, defaults: { userId: finance.id, balance: 0.00 } });

    // Seed default Categories
    const defaultCategories = [
      { name: 'Office Supplies', code: 'OFFICE_SUPPLIES', description: 'Stationery, paper, toner, and printing supplies' },
      { name: 'Travel & Transport', code: 'TRAVEL_TRANSPORT', description: 'Taxi, fuel, parking, and transit fares' },
      { name: 'Meals & Food', code: 'MEALS_FOOD', description: 'Client entertainment, team lunches, and catering' },
      { name: 'Maintenance', code: 'MAINTENANCE', description: 'Repairs, hardware fixes, and cleaning services' },
      { name: 'Utilities', code: 'UTILITIES', description: 'Electricity, water, and internet bills' },
      { name: 'Subscriptions', code: 'SUBSCRIPTIONS', description: 'Software tools, licenses, and cloud services' },
      { name: 'Others', code: 'OTHERS', description: 'Miscellaneous unclassified expenses' },
    ];

    for (const cat of defaultCategories) {
      await Category.findOrCreate({
        where: { code: cat.code },
        defaults: cat,
      });
    }

    // Seed default System Settings
    const defaultSettings = [
      { key: 'FINANCE_EXPIRY_WORKING_DAYS', value: '4', description: 'Working days before Finance review auto-expires back to Principal' },
      { key: 'LOW_BALANCE_THRESHOLD_PERCENT', value: '20', description: 'Percentage of total credit triggering Low Balance Alert' },
      { key: 'ALLOW_STAFF_REGISTRATION', value: 'true', description: 'Enable public staff user self-registration' },
    ];

    for (const set of defaultSettings) {
      await SystemSetting.findOrCreate({
        where: { key: set.key },
        defaults: set,
      });
    }

  } catch (error) {
    logger.error('❌ Database initialization and seeding failed:', error);
    throw error;
  }
};

export default initializeDatabase;
