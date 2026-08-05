import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const ExpenseEntry = sequelize.define(
  'ExpenseEntry',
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
    requestId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0.01,
      },
    },
    category: {
      type: DataTypes.ENUM(
        'Office Supplies',
        'Travel & Transport',
        'Meals & Food',
        'Maintenance',
        'Utilities',
        'Subscriptions',
        'Others'
      ),
      allowNull: false,
    },
    vendor: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    expenseDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    receiptUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    invoiceUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    supportingDocs: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
      get() {
        const rawValue = this.getDataValue('supportingDocs');
        if (rawValue === null || rawValue === undefined) {
          return [];
        }
        if (Array.isArray(rawValue)) {
          return rawValue;
        }
        if (typeof rawValue === 'string') {
          const trimmed = rawValue.trim();
          if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
            try {
              const parsed = JSON.parse(trimmed);
              if (Array.isArray(parsed)) return parsed;
              if (parsed && typeof parsed === 'object') return [parsed];
            } catch (e) {
              // Ignore
            }
          }
          if (trimmed === '' || trimmed === 'null' || trimmed === '[]' || trimmed === '{}') {
            return [];
          }
          return [trimmed];
        }
        if (typeof rawValue === 'object') {
          return [rawValue];
        }
        return [];
      },
    },
  },
  {
    indexes: [
      {
        fields: ['userId'],
      },
      {
        fields: ['category'],
      },
      {
        fields: ['expenseDate'],
      },
    ],
  }
);

export default ExpenseEntry;
