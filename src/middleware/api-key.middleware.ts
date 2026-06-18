import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../persistence/prisma';
import { AuthFailureError, BadRequestError } from '../core/api-error';

const HEADER = 'x-api-key';

/**
 * Validates `x-api-key` against `api_keys` and attaches `req.apiKey`.
 */
export function apiKeyMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction,
): void {
    void (async () => {
        const raw = req.header(HEADER);
        if (!raw || raw.trim().length === 0) {
            next(new BadRequestError('API key is required'));
            return;
        }

        const apiKey = await prisma.apiKey.findFirst({
            where: { key: raw.trim(), status: true },
        });

        if (!apiKey) {
            next(new AuthFailureError('Invalid API key'));
            return;
        }

        req.apiKey = apiKey;
        next();
    })().catch(next);
}

export default apiKeyMiddleware;
