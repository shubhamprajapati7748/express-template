import type { ApiKey } from '../persistence/prisma';
import type { AuthPrincipal } from './user';

declare global {
    namespace Express {
        interface Request {
            apiKey?: ApiKey;
            user?: AuthPrincipal;
        }
    }
}

export { };
