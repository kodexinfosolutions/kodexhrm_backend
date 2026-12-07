import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function createFirstAdmin() {
  const email = process.env.ADMIN_EMAIL || 'admin@hr.com';
  const password = process.env.ADMIN_PASSWORD || 'Admin@Kodex2026!';
  const name = process.env.ADMIN_NAME || 'System Administrator';

  console.log(`Checking admin account for: ${email}...`);

  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    console.log(`Admin account already exists: ${existing.email} (ID: ${existing.id})`);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const admin = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: Role.ADMIN,
      isActive: true,
    },
  });

  console.log(`Initial Administrator created successfully!`);
  console.log(`ID: ${admin.id}`);
  console.log(`Name: ${admin.name}`);
  console.log(`Email: ${admin.email}`);
  console.log(`Role: ${admin.role}`);
}

createFirstAdmin()
  .catch((e) => {
    console.error('Failed to create admin:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
