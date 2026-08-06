import { sequelize, User, Wallet, Category, SystemSetting, CashPool } from '../models/index.js';
import logger from '../utils/logger.js';

const initializeDatabase = async () => {
  try {
    logger.info('🔄 Syncing database tables...');
    try {
      await sequelize.sync({ alter: true });
    } catch (alterError) {
      logger.warn('⚠️ Database alter:true failed, falling back to simple sync:', alterError.message);
      await sequelize.sync();
    }
    logger.info('✅ Database schema synced.');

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

    // Seed default Staff user
    const staffEmail = 'staff@pettycash.com';
    let staff = await User.findOne({ where: { email: staffEmail } });
    if (!staff) {
      staff = await User.create({
        name: 'Staff Employee',
        email: staffEmail,
        password: 'Staff123!',
        role: 'Staff',
        isVerified: true,
      });
      logger.info(`👤 Seeded default Staff user: ${staffEmail}`);
    }

    // Seed/unify exactly ONE global organization wallet record
    const wallets = await Wallet.findAll();
    if (wallets.length === 0) {
      await Wallet.create({ userId: staff.id, balance: 50000.0 });
      logger.info('💳 Seeded single global Petty Cash Wallet with balance 50,000.00');
    } else {
      // Keep only the first wallet and delete the rest to enforce exactly one global wallet
      if (wallets.length > 1) {
        for (let i = 1; i < wallets.length; i++) {
          await wallets[i].destroy();
        }
        logger.info('🧹 Cleaned up extra wallets, kept the global wallet.');
      }
      // Ensure the global wallet has the expected starting/current balance if it was just seeded
      const globalWallet = wallets[0];
      if (parseFloat(globalWallet.balance) === 250.0 || parseFloat(globalWallet.balance) === 0.0) {
        await globalWallet.update({ balance: 50000.0 });
        logger.info('💳 Reset global Petty Cash Wallet balance to 50,000.00');
      }
    }

    // Seed default Categories
    const defaultCategories = [
      {
        name: 'Office Supplies',
        code: 'OFFICE_SUPPLIES',
        description: 'Stationery, paper, toner, and printing supplies',
      },
      {
        name: 'Travel & Transport',
        code: 'TRAVEL_TRANSPORT',
        description: 'Taxi, fuel, parking, and transit fares',
      },
      {
        name: 'Meals & Food',
        code: 'MEALS_FOOD',
        description: 'Client entertainment, team lunches, and catering',
      },
      {
        name: 'Maintenance',
        code: 'MAINTENANCE',
        description: 'Repairs, hardware fixes, and cleaning services',
      },
      {
        name: 'Utilities',
        code: 'UTILITIES',
        description: 'Electricity, water, and internet bills',
      },
      {
        name: 'Subscriptions',
        code: 'SUBSCRIPTIONS',
        description: 'Software tools, licenses, and cloud services',
      },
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
      {
        key: 'FINANCE_EXPIRY_WORKING_DAYS',
        value: '4',
        description: 'Working days before Finance review auto-expires back to Principal',
      },
      {
        key: 'LOW_BALANCE_THRESHOLD_AMOUNT',
        value: '5000',
        description: 'Wallet Alert Threshold amount (₹) triggering Low Balance Alert',
      },
      {
        key: 'ALLOW_STAFF_REGISTRATION',
        value: 'true',
        description: 'Enable public staff user self-registration',
      },
    ];

    for (const set of defaultSettings) {
      await SystemSetting.findOrCreate({
        where: { key: set.key },
        defaults: set,
      });
    }

    // Seed default Cash Pool
    const pool = await CashPool.findOne();
    if (!pool) {
      await CashPool.create({
        balance: 10000.0,
        lastReplenishedAt: new Date(),
      });
      logger.info('💵 Seeded default Cash Pool with balance 10,000.00');
    }
  } catch (error) {
    logger.error('❌ Database initialization and seeding failed:', error);
    throw error;
  }
};

export default initializeDatabase;
