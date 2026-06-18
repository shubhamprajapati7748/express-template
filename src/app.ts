import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import logger from './core/logger.js';
import { config } from './config.js';
import { errorHandler } from './middleware/error.middleware.js';
import { NotFoundError } from './core/api-error.js';
// import { generateOpenAPIDocument } from './docs/swagger.js';
import swaggerUi from 'swagger-ui-express';
import apiRouter from './api/index';

type RequestWithId = Request & { requestId: string };

function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
    const requestId = req.get('x-request-id') ?? crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    (req as RequestWithId).requestId = requestId;
    next();
}

/**
 * One line per request when the response completes: status, duration, matched route pattern (when available), request id.
 * 2xx/3xx → info, 4xx → warn, 5xx → error (visible at default production LOG_LEVEL=info).
 */
function httpLogger(req: Request, res: Response, next: NextFunction): void {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
        const rounded = Math.round(durationMs * 100) / 100;
        const requestId = (req as RequestWithId).requestId;
        const routePattern =
            req.route?.path !== undefined
                ? `${req.baseUrl}${req.route.path}`.replace(/\/{2,}/g, '/') ||
                req.originalUrl
                : undefined;
        const payload = {
            type: 'http',
            method: req.method,
            path: req.originalUrl,
            ...(routePattern ? { routePattern } : {}),
            status: res.statusCode,
            durationMs: rounded,
            requestId,
            ip: req.ip,
        };
        if (res.statusCode >= 500) {
            logger.error('HTTP request failed', payload);
        } else if (res.statusCode >= 400) {
            logger.warn('HTTP client error', payload);
        } else {
            logger.info('HTTP request', payload);
        }
    });
    next();
}

export function createApp(): express.Application {
    const application = express();

    if (process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1') {
        application.set('trust proxy', 1);
    }

    application.disable('x-powered-by');

    application.use(helmet());

    application.use(
        cors({
            origin: [...config.server.originUrls],
            optionsSuccessStatus: 200,
            credentials: true,
        }),
    );

    application.use(express.json({ limit: '10mb' }));
    application.use(
        express.urlencoded({
            limit: '10mb',
            extended: true,
            parameterLimit: 50000,
        }),
    );
    application.use(cookieParser());

    application.use(requestIdMiddleware);
    application.use(httpLogger);

    application.get('/health', (_req, res) => {
        res.status(200).json({
            status: 'ok',
            uptimeSec: Math.round(process.uptime()),
            timestamp: new Date().toISOString(),
        });
    });

    // if (!config.env.isProduction) {
    //     application.use(
    //         '/api-docs',
    //         swaggerUi.serve,
    //         swaggerUi.setup(generateOpenAPIDocument(), {
    //             swaggerOptions: {
    //                 persistAuthorization: true,
    //                 tryItOutEnabled: true,
    //                 displayRequestDuration: true,
    //             },
    //             customCss: '.swagger-ui .topbar { display: none }',
    //         }),
    //     );
    // }

    application.use(apiRouter);

    application.use((_req, _res, next) => {
        next(new NotFoundError());
    });
    application.use(errorHandler);

    return application;
}

export const app = createApp();
