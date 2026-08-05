import { v4 as uuidv4 } from 'uuid';

export async function up(queryInterface) {
  const now = new Date();
  await queryInterface.bulkInsert(
    'SystemSettings',
    [
      {
        id: uuidv4(),
        key: 'FINANCE_EXPIRY_WORKING_DAYS',
        value: '4',
        description: 'Working days before Finance review auto-expires back to Principal',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        key: 'LOW_BALANCE_THRESHOLD_AMOUNT',
        value: '5000',
        description: 'Wallet Alert Threshold amount (₹) triggering Low Balance Alert',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        key: 'ALLOW_STAFF_REGISTRATION',
        value: 'true',
        description: 'Enable public staff user self-registration',
        createdAt: now,
        updatedAt: now,
      },
    ],
    {}
  );
}

export async function down(queryInterface) {
  await queryInterface.bulkDelete('SystemSettings', null, {});
}
