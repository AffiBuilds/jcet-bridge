import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';

dotenv.config();

const ADMIN_ID_REGEX = /^JCET-ADM-\d{3}$/;
const BCRYPT_ROUNDS = 10;

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminId = process.env.ADMIN_ID?.trim().toUpperCase();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME?.trim() || 'System Administrator';

  if (!adminId) {
    throw new Error('Missing required environment variable: ADMIN_ID');
  }
  if (!adminEmail) {
    throw new Error('Missing required environment variable: ADMIN_EMAIL');
  }
  if (!adminPassword) {
    throw new Error('Missing required environment variable: ADMIN_PASSWORD');
  }

  if (!ADMIN_ID_REGEX.test(adminId)) {
    throw new Error(
      `Invalid ADMIN_ID format "${adminId}". Expected pattern: ^JCET-ADM-\\d{3}$ (e.g., JCET-ADM-001).`
    );
  }

  if (adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
  }

  const existing = await prisma.user.findUnique({
    where: { idNumber: adminId },
    select: { id: true, idNumber: true },
  });

  if (existing) {
    console.log(`Admin with idNumber "${existing.idNumber}" already exists. Exiting without changes.`);
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);

  const created = await prisma.user.create({
    data: {
      idNumber: adminId,
      email: adminEmail,
      passwordHash,
      name: adminName,
      role: Role.ADMIN,
      isApproved: true,
      isActive: true,
    },
    select: {
      id: true,
      idNumber: true,
      email: true,
      role: true,
    },
  });

  console.log(`Admin account created: ${created.idNumber} (${created.email})`);
}

main()
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Failed to create admin:', message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
