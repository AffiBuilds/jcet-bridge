import { LibrarySettings, PrismaClient } from '@prisma/client';
import { prisma } from '../config/db.js';

type SettingsClient = Pick<PrismaClient, 'librarySettings'>;

export async function getLibrarySettings(
  client: SettingsClient = prisma
): Promise<LibrarySettings> {
  return client.librarySettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  });
}
