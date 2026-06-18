
import { NextFunction, Request, Response } from 'express';
import logger, { logRequestError } from '../core/logger';
import { config } from '../config';
import { ApiError, ErrorType } from '../core/api-error';

type RequestWithId = Request & { requestId?: string };

export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction,
) => {
    let statusCode = 500;
    let message = 'Something went wrong';
    const errors: string[] = [];
    const requestId = (req as RequestWithId).requestId;
    const routePattern =
        req.route?.path !== undefined
            ? `${req.baseUrl}${req.route.path}`.replace(/\/{2,}/g, '/') ||
              req.originalUrl
            : undefined;

    const baseMeta = {
        requestId,
        method: req.method,
        path: req.originalUrl,
        ...(routePattern ? { routePattern } : {}),
        ip: req.ip,
    };

    if (err instanceof ApiError) {
        if (err.type === ErrorType.INTERNAL) {
            logRequestError(err, { ...baseMeta, errorType: err.type });
        } else {
            logger.warn(err.message, {
                ...baseMeta,
                errorType: err.type,
            });
        }
        ApiError.handle(err, res);
        return;
    }

    logRequestError(err, baseMeta);

    if (!config.env.isProduction) {
        message = err?.message || message;
        errors.push(err?.message);
    }

    res.status(statusCode).json({
        success: false,
        statusCode,
        message,
        ...(errors.length > 0 && !config.env.isProduction && { errors }),
        timeStamp: new Date().toISOString(),
        path: req.originalUrl,
    });
};
