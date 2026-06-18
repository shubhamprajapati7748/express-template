import type { NextFunction, Request, Response } from 'express';
import type { Permission } from '../persistence/prisma';
import { ForbiddenError, InternalError } from '../core/api-error';

/**
 * Ensures the resolved API key includes the given permission.
 */
export function permission(required: Permission) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const key = req.apiKey;
        if (!key) {
            next(new InternalError('API key context missing'));
            return;
        }
        if (!key.permissions.includes(required)) {
            next(new ForbiddenError('Missing required permission'));
            return;
        }
        next();
    };
}
