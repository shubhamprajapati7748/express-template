import fs from 'node:fs';
import path from 'node:path';
import util from 'node:util';
import {
    createLogger,
    format,
    transports,
    type Logger,
} from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { config } from '../config';

const SKIP_META_KEYS = new Set([
    'level',
    'message',
    'timestamp',
    'stack',
    'splat',
    'service',
]);

function resolveLogDir(): string {
    const raw = config.logging.directory?.trim();
    const dir = raw ? path.resolve(raw) : path.resolve('logs');
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
}

const logDir = resolveLogDir();

function resolveLogLevel(): string {
    const fromEnv = process.env.LOG_LEVEL?.trim().toLowerCase();
    if (fromEnv) return fromEnv;
    return config.env.isProduction ? 'info' : 'debug';
}

const logLevel = resolveLogLevel();

function metaObject(info: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(info)) {
        if (!SKIP_META_KEYS.has(key)) out[key] = info[key];
    }
    return out;
}

const jsonLineFormat = format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format((info) => {
        const { timestamp, level, message, stack, ...rest } = info;
        const meta = metaObject(rest as Record<string, unknown>);
        return {
            timestamp,
            level,
            message,
            ...(stack ? { stack } : {}),
            ...(Object.keys(meta).length ? { meta } : {}),
            service: 'edplus-admin-api',
            env: config.env.nodeEnv,
        };
    })(),
    format.json(),
);

function createDailyRotateFile(): DailyRotateFile {
    return new DailyRotateFile({
        level: 'debug',
        filename: path.join(logDir, '%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '14d',
        format: jsonLineFormat,
    });
}

const SERVICE_LABEL = 'api';

const consoleFormat = format.combine(
    format.colorize({ level: true }),
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    format.errors({ stack: true }),
    format.printf((info) => {
        const rec = info as Record<string, unknown>;
        const ts = String(rec.timestamp ?? '');
        const levelStr = String(rec.level ?? '');
        const msg = String(rec.message ?? '');
        const stack = rec.stack ? String(rec.stack) : '';
        const meta = metaObject(rec);
        const metaStr = Object.keys(meta).length
            ? ` ${util.inspect(meta, { depth: 6, colors: true, breakLength: 120 })}`
            : '';
        const stackStr = stack ? `\n${stack}` : '';
        return `${ts} ${levelStr} [${SERVICE_LABEL}] ${msg}${metaStr}${stackStr}`;
    }),
);

const dailyFile = createDailyRotateFile();

const consoleTransport = new transports.Console({
    format: consoleFormat,
});

const rootLogger: Logger = createLogger({
    level: logLevel,
    defaultMeta: { service: 'edplus-admin-api' },
    transports: [consoleTransport, dailyFile],
    exceptionHandlers: [
        new transports.Console({ format: consoleFormat }),
        createDailyRotateFile(),
    ],
    rejectionHandlers: [
        new transports.Console({ format: consoleFormat }),
        createDailyRotateFile(),
    ],
    exitOnError: false,
});

/**
 * Normalize unknown throws into an Error with stack when possible.
 */
export function toError(error: unknown): Error {
    if (error instanceof Error) return error;
    if (typeof error === 'string') return new Error(error);
    try {
        return new Error(JSON.stringify(error));
    } catch {
        return new Error('Unknown error');
    }
}

/**
 * Log structured error with stack trace (file + console).
 */
export function logRequestError(
    error: unknown,
    context: Record<string, unknown>,
): void {
    const err = toError(error);
    rootLogger.error(err.message, {
        ...context,
        errorName: err.name,
        stack: err.stack,
    });
}

export default rootLogger;
