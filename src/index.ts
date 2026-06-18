import 'dotenv/config';
import http from 'node:http';
import logger from './core/logger.js';
import { config } from './config.js';
import { app } from './app.js';
import { connectDatabase, disconnectPrisma } from './persistence/prisma.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function setupProcessHandlers(): void {
    process.on('uncaughtException', (err: Error) => {
        logger.error('Uncaught Exception', {
            name: err.name,
            message: err.message,
            stack: err.stack,
        });
        process.exit(1);
    });

    process.on('unhandledRejection', (reason: unknown) => {
        const message =
            reason instanceof Error ? reason.message : String(reason);
        const stack = reason instanceof Error ? reason.stack : undefined;
        logger.error('Unhandled Rejection', { message, stack });
        process.exit(1);
    });
}

setupProcessHandlers();

function gracefulShutdown(server: http.Server, signal: NodeJS.Signals): void {
    logger.info('Shutdown signal received', { signal });

    const timer = setTimeout(() => {
        logger.error('Graceful shutdown timed out; exiting');
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref();

    server.close((err) => {
        clearTimeout(timer);
        if (err) {
            logger.error('Error while closing HTTP server', {
                message: err.message,
                stack: err.stack,
            });
            process.exit(1);
            return;
        }
        logger.info('HTTP server closed');
        void disconnectPrisma()
            .then(() => {
                process.exit(0);
            })
            .catch((e: unknown) => {
                const message = e instanceof Error ? e.message : String(e);
                logger.error('Prisma disconnect failed', { message });
                process.exit(1);
            });
    });
}

async function start(): Promise<void> {
    await connectDatabase();
    logger.info('Database connection ready');

    const server = http.createServer(app);

    // Align with common load balancer / reverse-proxy defaults (AWS ALB, etc.)
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;

    await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(config.server.port, '0.0.0.0', () => {
            server.off('error', reject);
            resolve();
        });
    });

    logger.info('HTTP server listening', {
        port: config.server.port,
        host: '0.0.0.0',
        env: config.env.nodeEnv,
        pid: process.pid,
    });

    process.once('SIGTERM', () => gracefulShutdown(server, 'SIGTERM'));
    process.once('SIGINT', () => gracefulShutdown(server, 'SIGINT'));
}

start().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? err.stack : undefined;
    logger.error('Fatal startup error', { message, stack });
    process.exit(1);
});
