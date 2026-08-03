import { DataTypes } from 'sequelize';

export async function up(queryInterface) {
  await queryInterface.createTable('PettyCashRequests', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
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
    },
    approvedAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    attachmentUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    receiptUrl: {
      type: DataTypes.STRING,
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
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: 'Users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    principalId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: 'Users', key: 'id' },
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
      references: { model: 'Users', key: 'id' },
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
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  });
}

export async function down(queryInterface) {
  await queryInterface.dropTable('PettyCashRequests');
}
