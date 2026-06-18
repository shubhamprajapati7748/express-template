import { CookieOptions } from 'express';

function requireEnv(key: string): string {
    const value = process.env[key];
    if (!value)
        throw new Error(`Missing required environment variable: ${key}`);
    return value;
}

function optionalEnv(key: string, fallback: string): string {
    return process.env[key] ?? fallback;
}

function parsePositiveInt(
    raw: string,
    envKey: string,
    min = 1,
    max = Number.MAX_SAFE_INTEGER,
): number {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < min || n > max)
        throw new Error(`Invalid ${envKey}: expected integer between ${min} and ${max}`);
    return n;
}

function parsePort(raw: string): number {
    return parsePositiveInt(raw, 'PORT', 1, 65535);
}

/** Comma-separated browser origins for CORS (e.g. `https://app.example.com,http://localhost:3000`). */
function parseOriginUrls(raw: string): readonly string[] {
    const urls = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    if (urls.length === 0)
        throw new Error('ORIGIN_URL must list at least one origin');
    return Object.freeze([...new Set(urls)]);
}

export interface AppConfig {
    readonly env: {
        readonly nodeEnv: string;
        readonly isProduction: boolean;
        readonly timeZone: string | undefined;
    };
    readonly server: {
        readonly port: number;
        /** Allowed `Origin` values for CORS (from comma-separated `ORIGIN_URL`). */
        readonly originUrls: readonly string[];
        readonly publicUrl: string;
    };
    readonly auth: {
        readonly jwt: {
            readonly accessTokenValiditySec: number;
            readonly refreshTokenValiditySec: number;
            readonly issuer: string;
            readonly audience: string;
            readonly privateKeyPem: string;
            readonly publicKeyPem: string;
        };
        readonly cookie: CookieOptions;
    };
    readonly logging: {
        readonly directory: string;
    };
    readonly database: {
        readonly url: string;
    };
    readonly aws: {
        readonly region: string;
        readonly accessKeyId: string;
        readonly secretAccessKey: string;
        readonly s3BucketName: string;
        readonly presignUrlExpireSec: number;
    };
    readonly otp: {
        readonly expireMin: number;
        readonly maxAttempts: number;
        readonly maxResends: number;
    };
    readonly passwordReset: {
        readonly tokenValiditySec: number;
    };
    readonly msg91: {
        readonly apiKey: string;
        readonly widgetId: string;
    };
    readonly crypto: {
        readonly piiEncryptionKey: Buffer;
    }
}

function buildConfig(): AppConfig {
    const nodeEnv = process.env.NODE_ENV ?? 'development';
    const isProduction = nodeEnv === 'production';
    const port = parsePort(optionalEnv('PORT', '3000'));
    const originUrls = parseOriginUrls(requireEnv('ORIGIN_URL'));
    const publicUrl =
        process.env.SERVER_URL ?? `http://localhost:${port}`;

    const accessTokenValiditySec = parsePositiveInt(
        requireEnv('ACCESS_TOKEN_VALIDITY_SEC'),
        'ACCESS_TOKEN_VALIDITY_SEC',
    );
    const refreshTokenValiditySec = parsePositiveInt(
        requireEnv('REFRESH_TOKEN_VALIDITY_SEC'),
        'REFRESH_TOKEN_VALIDITY_SEC',
    );

    const cookieMaxAgeSec = parsePositiveInt(
        optionalEnv('COOKIE_MAX_AGE_SEC', '3600'),
        'COOKIE_MAX_AGE_SEC',
    );
    const cookieDomain = process.env.COOKIE_DOMAIN;
    const cookieSameSite: CookieOptions['sameSite'] = isProduction
        ? 'none'
        : 'strict';

    const presignUrlExpireSec = parsePositiveInt(
        optionalEnv('PRESIGN_URL_EXPIRY', '600'),
        'PRESIGN_URL_EXPIRY',
    );
    const otpExpireMin = parsePositiveInt(
        optionalEnv('OTP_EXPIRE_MIN', '5'),
        'OTP_EXPIRE_MIN',
    );
    const maxOtpAttempts = parsePositiveInt(
        optionalEnv('MAX_OTP_ATTEMPTS', '5'),
        'MAX_OTP_ATTEMPTS',
    );
    const maxOtpResends = parsePositiveInt(
        optionalEnv('MAX_OTP_RESENDS', '1'),
        'MAX_OTP_RESENDS',
    );
    const passwordResetTokenValiditySec = parsePositiveInt(
        optionalEnv('PASSWORD_RESET_TOKEN_VALIDITY_SEC', '900'),
        'PASSWORD_RESET_TOKEN_VALIDITY_SEC',
    );

    const msg91ApiKey = requireEnv('MSG91_API_KEY');
    const msg91WidgetId = requireEnv('MSG91_WIDGET_ID');

    return Object.freeze({
        env: Object.freeze({
            nodeEnv,
            isProduction,
            timeZone: process.env.TIMEZONE,
        }),
        server: Object.freeze({
            port,
            originUrls,
            publicUrl,
        }),
        auth: Object.freeze({
            jwt: Object.freeze({
                accessTokenValiditySec,
                refreshTokenValiditySec,
                issuer: requireEnv('TOKEN_ISSUER'),
                audience: requireEnv('TOKEN_AUDIENCE'),
                privateKeyPem: Buffer.from(
                    requireEnv('JWT_PRIVATE_KEY_BASE64'),
                    'base64',
                ).toString('utf-8'),
                publicKeyPem: Buffer.from(
                    requireEnv('JWT_PUBLIC_KEY_BASE64'),
                    'base64',
                ).toString('utf-8'),
            }),
            cookie: {
                httpOnly: true,
                secure: isProduction,
                sameSite: cookieSameSite,
                maxAge: cookieMaxAgeSec * 1000,
                domain: isProduction ? cookieDomain : undefined,
                path: '/',
            },
        }),
        logging: Object.freeze({
            directory: optionalEnv('LOG_DIRECTORY', 'logs'),
        }),
        database: Object.freeze({
            url: requireEnv('DATABASE_URL'),
        }),
        aws: Object.freeze({
            region: requireEnv('AWS_REGION'),
            accessKeyId: requireEnv('AWS_ACCESS_KEY_ID'),
            secretAccessKey: requireEnv('AWS_SECRET_ACCESS_KEY'),
            s3BucketName: requireEnv('S3_BUCKET_NAME'),

            presignUrlExpireSec,
        }),
        otp: Object.freeze({
            expireMin: otpExpireMin,
            maxAttempts: maxOtpAttempts,
            maxResends: maxOtpResends,
        }),
        passwordReset: Object.freeze({
            tokenValiditySec: passwordResetTokenValiditySec,
        }),
        msg91: Object.freeze({
            apiKey: msg91ApiKey,
            widgetId: msg91WidgetId,
        }),
        crypto: Object.freeze({
            piiEncryptionKey: Buffer.from(
                requireEnv('PII_ENCRYPTION_KEY'),
                'hex',
            ),
        }),

    });
}

/** Single application configuration object (loaded once at startup). */
export const config: AppConfig = buildConfig();
