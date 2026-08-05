import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const PettyCashRequest = sequelize.define(
  'PettyCashRequest',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    requestedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },
    approvedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    priority: {
      type: DataTypes.ENUM('Low', 'Medium', 'High'),
      allowNull: false,
      defaultValue: 'Medium',
    },
    difference: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(
        'SUBMITTED',
        'APPROVED_PRINCIPAL',
        'PARTIAL_APPROVED_PRINCIPAL',
        'REJECTED_PRINCIPAL',
        'APPROVED_FINANCE',
        'PARTIAL_APPROVED_FINANCE',
        'REJECTED_FINANCE',
        'CLARIFICATION_REQUESTED',
        'CHEQUE_ISSUED',
        'WALLET_CREDITED',
        'EXPENSE_SETTLED',
        'EXPIRED_RETURNED'
      ),
      allowNull: false,
      defaultValue: 'SUBMITTED',
    },
    attachmentUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    receiptUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    principalId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    principalRecommendedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    principalComment: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    principalActionDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    financeId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    financeComment: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    financeActionDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    clarificationQuestion: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    clarificationAnswer: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    indexes: [
      {
        fields: ['userId'],
      },
      {
        fields: ['status'],
      },
    ],
  }
);

export default PettyCashRequest;
