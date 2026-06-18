import crypto from 'crypto';
import { config } from '../config';

const ALGO = 'aes-256-gcm';

function encryptPII(plainText: string): Uint8Array<ArrayBuffer> {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(ALGO, config.crypto.piiEncryptionKey, iv);

    const encrypted = Buffer.concat([
        cipher.update(plainText, 'utf-8'),
        cipher.final(),
    ]);

    const authTag = cipher.getAuthTag();

    return new Uint8Array(Buffer.concat([iv, authTag, encrypted]));
}

function decryptPII(buffer: Uint8Array): string {
    const payload = Buffer.from(buffer); // convert here

    const iv = payload.subarray(0, 12);
    const authTag = payload.subarray(12, 28);
    const encrypted = payload.subarray(28);

    const decipher = crypto.createDecipheriv(ALGO, config.crypto.piiEncryptionKey, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
    ]);

    return decrypted.toString('utf-8');
}

export default {
    encryptPII,
    decryptPII,
};
