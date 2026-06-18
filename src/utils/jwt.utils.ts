import { promisify } from 'util';
import {
    sign,
    verify,
    TokenExpiredError as JwtTokenExpiredError,
} from 'jsonwebtoken';
import { InternalError, BadTokenError, TokenExpiredError } from '../core/api-error';
import { config } from '../config';
import { Role } from '../types/user';

/*
 * issuer — Software organization who issues the token.
 * subject — Intended user of the token.
 * audience — Basically identity of the intended recipient of the token.
 * expiresIn — Expiration time after which the token will be invalid.
 * algorithm — Encryption algorithm to be used to protect the token.
 */

export class JwtPayload {
    aud: string;
    sub: string;
    iss: string;
    iat: number;
    exp: number;
    prm: string;
    role: Role;

    constructor(
        issuer: string,
        audience: string,
        subject: string,
        param: string,
        role: Role,
        validity: number,
    ) {
        this.iss = issuer;
        this.aud = audience;
        this.sub = subject;
        this.iat = Math.floor(Date.now() / 1000);
        this.exp = this.iat + validity;
        this.prm = param;
        this.role = role;
    }
}

async function readPublicKey(): Promise<string> {
    return config.auth.jwt.publicKeyPem;
}

async function readPrivateKey(): Promise<string> {
    return config.auth.jwt.privateKeyPem;
}

async function encode(payload: JwtPayload): Promise<string> {
    const cert = await readPrivateKey();
    if (!cert) throw new InternalError('Token generation failure');
    // @ts-expect-error cert is valid
    return promisify(sign)({ ...payload }, cert, { algorithm: 'RS256' });
}

/**
 * This method checks the token and returns the decoded data when token is valid in all respect
 */
async function validate(token: string): Promise<JwtPayload> {
    const cert = await readPublicKey();
    try {
        // @ts-expect-error cert is valid
        return (await promisify(verify)(token, cert)) as JwtPayload;
    } catch (e) {
        if (e instanceof JwtTokenExpiredError) {
            throw new TokenExpiredError();
        }
        // throws error if the token has not been encrypted by the private key
        throw new BadTokenError();
    }
}

/**
 * Returns the decoded payload if the signature is valid even if it is expired
 */
async function decode(token: string): Promise<JwtPayload> {
    const cert = await readPublicKey();
    try {
        // @ts-expect-error cert is valid
        return (await promisify(verify)(token, cert, {
            ignoreExpiration: true,
        })) as JwtPayload;
    } catch (_e) {
        throw new BadTokenError();
    }
}

/** RS256 token after forgot-password OTP; not a session JWT. */
export type PasswordResetJwtClaims = {
    iss: string;
    aud: string;
    sub: string;
    mob: string;
    iat: number;
    exp: number;
};

const PASSWORD_RESET_AUDIENCE = 'password-reset';

async function encodePasswordResetToken(
    employeeId: bigint,
    mobileNumber: string,
): Promise<string> {
    const cert = await readPrivateKey();
    if (!cert) throw new InternalError('Token generation failure');
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + config.passwordReset.tokenValiditySec;
    const payload: PasswordResetJwtClaims = {
        iss: config.auth.jwt.issuer,
        aud: PASSWORD_RESET_AUDIENCE,
        sub: employeeId.toString(),
        mob: mobileNumber,
        iat,
        exp,
    };
    // @ts-expect-error cert is valid
    return promisify(sign)(payload, cert, { algorithm: 'RS256' });
}

async function validatePasswordResetToken(
    token: string,
): Promise<PasswordResetJwtClaims> {
    const cert = await readPublicKey();
    try {
        // @ts-expect-error cert is valid
        const decoded = (await promisify(verify)(token, cert)) as PasswordResetJwtClaims;
        if (decoded.aud !== PASSWORD_RESET_AUDIENCE) {
            throw new BadTokenError();
        }
        return decoded;
    } catch (e) {
        if (e instanceof JwtTokenExpiredError) {
            throw new TokenExpiredError();
        }
        throw new BadTokenError();
    }
}

export default {
    encode,
    validate,
    decode,
    encodePasswordResetToken,
    validatePasswordResetToken,
};
