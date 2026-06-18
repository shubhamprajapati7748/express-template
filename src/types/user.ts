import type { EmployeeKeystore, StudentKeystore } from '@prisma/client';

export type {
    Employee,
    EmployeeKeystore,
    Student,
    StudentKeystore,
} from '@prisma/client';

/** JWT and route authorization role (matches `JwtPayload.role`). */
export enum Role {
    STUDENT = 'STUDENT',
    EMPLOYEE = 'EMPLOYEE',
}

/** Authenticated principal after JWT + keystore validation. */
export type AuthPrincipal = {
    id: bigint;
    role: Role;
    keystore: StudentKeystore | EmployeeKeystore;
};

export type Tokens = {
    accessToken: string;
    refreshToken: string;
};
