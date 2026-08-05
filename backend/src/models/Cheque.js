import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Cheque = sequelize.define(
  'Cheque',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    requestId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    chequeNumber: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    bankName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    issueDate: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    issuedBy: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('ISSUED', 'CLEARED', 'CANCELLED'),
      allowNull: false,
      defaultValue: 'ISSUED',
    },
  },
  {
    indexes: [
      {
        fields: ['requestId'],
      },
      {
        fields: ['chequeNumber'],
      },
    ],
  }
);

export default Cheque;
