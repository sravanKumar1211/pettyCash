import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Wallet = sequelize.define(
  'Wallet',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
    },
    balance: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0.0,
      validate: {
        min: 0.0,
      },
    },
  },
  {
    indexes: [
      {
        unique: true,
        fields: ['userId'],
      },
    ],
  }
);

export default Wallet;
