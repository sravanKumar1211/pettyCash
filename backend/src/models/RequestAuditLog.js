import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const RequestAuditLog = sequelize.define(
  'RequestAuditLog',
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
    fromStatus: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    toStatus: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    actionBy: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    actionRole: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    comment: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    approvedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    oldValue: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    newValue: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    indexes: [
      {
        fields: ['requestId'],
      },
    ],
  }
);

export default RequestAuditLog;
