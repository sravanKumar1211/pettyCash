import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const CashPool = sequelize.define('CashPool', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  balance: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 10000.0,
    validate: {
      min: 0.0,
    },
  },
  lastReplenishedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
});

export default CashPool;
