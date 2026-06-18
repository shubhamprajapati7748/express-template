import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../core/api-error';
import { Role } from '../types/user';

/**
 * Requires `req.user.role` to match one of the allowed roles (after `authMiddleware`).
 */
export function authorize(...allowed: Role[]) {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const user = req.user;
        if (!user) {
            next(new ForbiddenError('Authentication required'));
            return;
        }
        if (!allowed.includes(user.role)) {
            next(new ForbiddenError('Permission denied'));
            return;
        }
        next();
    };
}
