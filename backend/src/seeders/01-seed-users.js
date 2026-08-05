import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

export async function up(queryInterface) {
  const principalId = uuidv4();
  const financeId = uuidv4();
  const staffId = uuidv4();

  const salt = await bcrypt.genSalt(10);
  const principalPass = await bcrypt.hash('Principal123!', salt);
  const financePass = await bcrypt.hash('Finance123!', salt);
  const staffPass = await bcrypt.hash('Staff123!', salt);

  const now = new Date();

  // Seed Users
  await queryInterface.bulkInsert(
    'Users',
    [
      {
        id: principalId,
        name: 'Principal Administrator',
        email: 'principal@pettycash.com',
        password: principalPass,
        role: 'Principal',
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: financeId,
        name: 'Finance Manager',
        email: 'finance@pettycash.com',
        password: financePass,
        role: 'Finance Head',
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: staffId,
        name: 'Staff Employee',
        email: 'staff@pettycash.com',
        password: staffPass,
        role: 'Staff',
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    {}
  );

  // Seed User Wallets
  await queryInterface.bulkInsert(
    'Wallets',
    [
      {
        id: uuidv4(),
        userId: principalId,
        balance: 0.0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        userId: financeId,
        balance: 0.0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        userId: staffId,
        balance: 250.0,
        createdAt: now,
        updatedAt: now,
      },
    ],
    {}
  );
}

export async function down(queryInterface) {
  await queryInterface.bulkDelete('Wallets', null, {});
  await queryInterface.bulkDelete('Users', null, {});
}
