import { v4 as uuidv4 } from 'uuid';

export async function up(queryInterface) {
  const now = new Date();
  await queryInterface.bulkInsert(
    'CashPools',
    [
      {
        id: uuidv4(),
        balance: 10000.0,
        lastReplenishedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ],
    {}
  );
}

export async function down(queryInterface) {
  await queryInterface.bulkDelete('CashPools', null, {});
}
