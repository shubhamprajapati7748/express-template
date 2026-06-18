import { Response } from 'express';
import { config } from '../config';
import type { Tokens } from '../types/user';

const CookieKeys = {
    REFRESH_TOKEN: 'refreshToken',
    ACCESS_TOKEN: 'accessToken',
} as const;

export function setCookies(res: Response, tokens: Tokens): void {
    res.cookie(CookieKeys.REFRESH_TOKEN, tokens.refreshToken, config.auth.cookie);
    res.cookie(CookieKeys.ACCESS_TOKEN, tokens.accessToken, config.auth.cookie);
}

export function clearCookies(res: Response): void {
    res.clearCookie(CookieKeys.REFRESH_TOKEN, config.auth.cookie);
    res.clearCookie(CookieKeys.ACCESS_TOKEN, config.auth.cookie);
}
