import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const WalletLedger = sequelize.define(
  'WalletLedger',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    walletId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    requestId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    chequeId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    referenceNumber: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    chequeNumber: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    type: {
      type: DataTypes.ENUM('CREDIT', 'DEBIT'),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    balanceAfter: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    performedBy: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  },
  {
    indexes: [
      {
        fields: ['walletId'],
      },
      {
        fields: ['userId'],
      },
      {
        fields: ['type'],
      },
    ],
  }
);

export default WalletLedger;
