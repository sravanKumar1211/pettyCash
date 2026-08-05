import { v4 as uuidv4 } from 'uuid';

export async function up(queryInterface) {
  const now = new Date();
  await queryInterface.bulkInsert(
    'Categories',
    [
      {
        id: uuidv4(),
        name: 'Office Supplies',
        code: 'OFFICE_SUPPLIES',
        description: 'Stationery, paper, toner, and printing supplies',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        name: 'Travel & Transport',
        code: 'TRAVEL_TRANSPORT',
        description: 'Taxi, fuel, parking, and transit fares',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        name: 'Meals & Food',
        code: 'MEALS_FOOD',
        description: 'Client entertainment, team lunches, and catering',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        name: 'Maintenance',
        code: 'MAINTENANCE',
        description: 'Repairs, hardware fixes, and cleaning services',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        name: 'Utilities',
        code: 'UTILITIES',
        description: 'Electricity, water, and internet bills',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        name: 'Subscriptions',
        code: 'SUBSCRIPTIONS',
        description: 'Software tools, licenses, and cloud services',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: uuidv4(),
        name: 'Others',
        code: 'OTHERS',
        description: 'Miscellaneous unclassified expenses',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    {}
  );
}

export async function down(queryInterface) {
  await queryInterface.bulkDelete('Categories', null, {});
}
