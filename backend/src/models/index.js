import sequelize from '../config/db.js';
import User from './User.js';
import RefreshToken from './RefreshToken.js';
import PettyCashRequest from './PettyCashRequest.js';
import RequestAuditLog from './RequestAuditLog.js';
import Cheque from './Cheque.js';
import Wallet from './Wallet.js';
import WalletLedger from './WalletLedger.js';
import Transaction from './Transaction.js';
import CashPool from './CashPool.js';
import ExpenseEntry from './ExpenseEntry.js';
import Notification from './Notification.js';
import Category from './Category.js';
import Holiday from './Holiday.js';
import SystemSetting from './SystemSetting.js';
import UserFcmToken from './UserFcmToken.js';

// User <-> RefreshToken
User.hasMany(RefreshToken, { foreignKey: 'userId', as: 'refreshTokens', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> UserFcmToken
User.hasMany(UserFcmToken, { foreignKey: 'userId', as: 'fcmTokens', onDelete: 'CASCADE' });
UserFcmToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// User <-> PettyCashRequest (requester, principal, finance)
User.hasMany(PettyCashRequest, { foreignKey: 'userId', as: 'requests', onDelete: 'CASCADE' });
PettyCashRequest.belongsTo(User, { foreignKey: 'userId', as: 'requester' });

User.hasMany(PettyCashRequest, { foreignKey: 'principalId', as: 'principalReviews' });
PettyCashRequest.belongsTo(User, { foreignKey: 'principalId', as: 'principal' });

User.hasMany(PettyCashRequest, { foreignKey: 'financeId', as: 'financeReviews' });
PettyCashRequest.belongsTo(User, { foreignKey: 'financeId', as: 'finance' });

// PettyCashRequest <-> RequestAuditLog
PettyCashRequest.hasMany(RequestAuditLog, {
  foreignKey: 'requestId',
  as: 'auditLogs',
  onDelete: 'CASCADE',
});
RequestAuditLog.belongsTo(PettyCashRequest, { foreignKey: 'requestId' });
RequestAuditLog.belongsTo(User, { foreignKey: 'actionBy', as: 'actor' });

// PettyCashRequest <-> Cheque
PettyCashRequest.hasOne(Cheque, { foreignKey: 'requestId', as: 'cheque' });
Cheque.belongsTo(PettyCashRequest, { foreignKey: 'requestId' });
Cheque.belongsTo(User, { foreignKey: 'issuedBy', as: 'issuer' });

// User <-> Wallet
User.hasOne(Wallet, { foreignKey: 'userId', as: 'wallet', onDelete: 'CASCADE' });
Wallet.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Wallet <-> WalletLedger
Wallet.hasMany(WalletLedger, { foreignKey: 'walletId', as: 'ledgerEntries', onDelete: 'CASCADE' });
WalletLedger.belongsTo(Wallet, { foreignKey: 'walletId' });
WalletLedger.belongsTo(User, { foreignKey: 'userId', as: 'user' });
WalletLedger.belongsTo(User, { foreignKey: 'performedBy', as: 'performer' });
WalletLedger.belongsTo(PettyCashRequest, { foreignKey: 'requestId', as: 'request' });

// User <-> ExpenseEntry
User.hasMany(ExpenseEntry, { foreignKey: 'userId', as: 'expenses', onDelete: 'CASCADE' });
ExpenseEntry.belongsTo(User, { foreignKey: 'userId', as: 'user' });

PettyCashRequest.hasMany(ExpenseEntry, { foreignKey: 'requestId', as: 'expenses' });
ExpenseEntry.belongsTo(PettyCashRequest, { foreignKey: 'requestId', as: 'request' });

// User <-> Notification
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// PettyCashRequest <-> Transaction
PettyCashRequest.hasMany(Transaction, { foreignKey: 'requestId', as: 'transactions' });
Transaction.belongsTo(PettyCashRequest, { foreignKey: 'requestId' });
Transaction.belongsTo(User, { foreignKey: 'performedBy', as: 'performer' });

export {
  sequelize,
  User,
  RefreshToken,
  PettyCashRequest,
  RequestAuditLog,
  Cheque,
  Wallet,
  WalletLedger,
  Transaction,
  CashPool,
  ExpenseEntry,
  Notification,
  Category,
  Holiday,
  SystemSetting,
  UserFcmToken,
};
