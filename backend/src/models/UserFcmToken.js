import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const UserFcmToken = sequelize.define(
  'UserFcmToken',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id',
    },
    fcmToken: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'fcm_token',
    },
    deviceName: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'device_name',
    },
    browser: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    platform: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
  },
  {
    tableName: 'user_fcm_tokens',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['user_id'],
      },
      {
        fields: ['is_active'],
      },
    ],
  }
);

export default UserFcmToken;
