import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma, type ApiKey, type Permission } from '@prisma/client';
import { Pool } from 'pg';
import { config } from '../config';

export type { ApiKey, Permission, Prisma };

/**
 * Single PrismaClient instance. In development, reuse the same instance across
 * nodemon reloads to avoid exhausting DB connections.
 */
const globalForPrisma = globalThis as unknown as {
    prisma?: PrismaClient;
    pgPool?: Pool;
};

function getPool(): Pool {
    if (!globalForPrisma.pgPool) {
        globalForPrisma.pgPool = new Pool({ connectionString: config.database.url });
    }
    return globalForPrisma.pgPool;
}

function createClient(): PrismaClient {
    const logQueries = config.env.isProduction ? false : process.env.PRISMA_LOG_QUERIES === 'true';
    const log: Prisma.LogLevel[] = logQueries
        ? ['query', 'error', 'warn']
        : ['error', 'warn'];
    const adapter = new PrismaPg(getPool());
    return new PrismaClient({ adapter, log });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (!config.env.isProduction) {
    globalForPrisma.prisma = prisma;
}

export async function connectDatabase(): Promise<void> {
    await prisma.$connect();
}

export async function disconnectPrisma(): Promise<void> {
    await prisma.$disconnect();
    await globalForPrisma.pgPool?.end();
    globalForPrisma.pgPool = undefined;
}
