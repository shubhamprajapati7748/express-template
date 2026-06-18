import { AuthFailureError, InternalError, NotFoundError } from '../core/api-error';
import JWT, { JwtPayload } from './jwt.utils';
import { config } from '../config';
import bcryptjs from 'bcryptjs';
import { Request } from 'express';
import { Role, type Employee, type Student, type Tokens } from '../types/user';

export type { Tokens };

export const getAccessToken = (req: Request): string => {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
        return authHeader.split(' ')[1]!;
    }

    const cookieToken: string | undefined = req.cookies?.accessToken;
    if (cookieToken && cookieToken.trim().length > 0) {
        return cookieToken;
    }

    throw new NotFoundError('Access token missing');
};

export const getRefreshToken = (req: Request): string => {
    if (req.body?.refreshToken) {
        return req.body.refreshToken;
    }

    if (req.cookies?.refreshToken) {
        return req.cookies.refreshToken;
    }
    throw new NotFoundError('Refresh Token is missing.');
};

export const validateTokenData = (payload: JwtPayload): boolean => {
    if (
        !payload ||
        !payload.iss ||
        !payload.sub ||
        !payload.aud ||
        !payload.prm ||
        payload.iss !== config.auth.jwt.issuer ||
        payload.aud !== config.auth.jwt.audience ||
        !/^\d+$/.test(payload.sub)
    )
        throw new AuthFailureError('Invalid Access Token');
    return true;
};

export const createTokens = async (
    user: Student | Employee,
    accessTokenKey: string,
    refreshTokenKey: string,
    role: Role,
): Promise<Tokens> => {
    const accessToken = await JWT.encode(
        new JwtPayload(
            config.auth.jwt.issuer,
            config.auth.jwt.audience,
            user.id.toString(),
            accessTokenKey,
            role,
            config.auth.jwt.accessTokenValiditySec,
        ),
    );

    if (!accessToken) throw new InternalError();

    const refreshToken = await JWT.encode(
        new JwtPayload(
            config.auth.jwt.issuer,
            config.auth.jwt.audience,
            user.id.toString(),
            refreshTokenKey,
            role,
            config.auth.jwt.refreshTokenValiditySec,
        ),
    );

    if (!refreshToken) throw new InternalError();

    return {
        accessToken: accessToken,
        refreshToken: refreshToken,
    };
};

export const isPasswordCorrect = async function (
    userPassword: string,
    hashedPassword: string,
) {
    return await bcryptjs.compare(userPassword, hashedPassword);
};

export const hashPassword = async function (password: string) {
    return await bcryptjs.hash(password, 12);
};
