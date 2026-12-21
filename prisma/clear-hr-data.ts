import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Tables to preserve (auth, admin settings, enterprise logo, and master lookup config)
const PRESERVED_TABLES = new Set([
  '_prisma_migrations',
  'user',
  'systemsetting',
  'setting',
  'adminsetting',
  'department',
  'leavetype',
  'salarycomponent',
]);

async function main() {
  console.log('Fetching public tables...');
  const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;`
  );

  const toTruncate = tables
    .map((t) => t.tablename)
    .filter((name) => !PRESERVED_TABLES.has(name.toLowerCase()));

  if (toTruncate.length === 0) {
    console.log('No operational HR tables found to clear.');
    return;
  }

  console.log('Clearing tables:', toTruncate.join(', '));
  const quoted = toTruncate.map((t) => `"${t}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE;`);
  console.log('All HR operational data cleared successfully. Admin user, settings, and master configs preserved.');
}

main()
  .catch((err) => {
    console.error('Failed to clear HR data:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
