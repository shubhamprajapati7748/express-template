import type { NextFunction, Request, Response } from 'express';
import JWT from '../utils/jwt.utils';
import { getAccessToken, validateTokenData } from '../utils/auth.utils';
import { prisma } from '../persistence/prisma';
import { AuthFailureError } from '../core/api-error';
import { Role, type AuthPrincipal } from '../types/user';

/**
 * Validates Bearer JWT, keystore (`prm`), and attaches `req.user`.
 */
export function authMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction,
): void {
    void (async () => {
        const token = getAccessToken(req);
        const payload = await JWT.validate(token);
        validateTokenData(payload);

        const role = payload.role as Role;
        if (role !== Role.STUDENT && role !== Role.EMPLOYEE) {
            next(new AuthFailureError('Invalid Access Token'));
            return;
        }
        if (role === Role.STUDENT) {
            const studentId = BigInt(payload.sub);
            const student = await prisma.student.findUnique({ where: { id: studentId } });
            if (!student || student.isDeleted) {
                next(new AuthFailureError('Invalid Access Token'));
                return;
            }
            const keystore = await prisma.studentKeystore.findFirst({
                where: {
                    studentId,
                    primaryKey: payload.prm,
                    status: true,
                },
            });
            if (!keystore) {
                next(new AuthFailureError('Invalid Access Token'));
                return;
            }
            const principal: AuthPrincipal = {
                id: student.id,
                role: Role.STUDENT,
                keystore,
            };
            req.user = principal;
            next();
            return;
        }

        if (role === Role.EMPLOYEE) {
            const employeeId = BigInt(payload.sub);
            const employee = await prisma.employee.findUnique({
                where: { id: employeeId },
            });
            if (!employee || !employee.isActive) {
                next(new AuthFailureError('Invalid Access Token'));
                return;
            }
            const keystore = await prisma.employeeKeystore.findFirst({
                where: {
                    employeeId,
                    primaryKey: payload.prm,
                    status: true,
                },
            });
            if (!keystore) {
                next(new AuthFailureError('Invalid Access Token'));
                return;
            }
            const principal: AuthPrincipal = {
                id: employee.id,
                role: Role.EMPLOYEE,
                keystore,
            };
            req.user = principal;
            next();
            return;
        }
    })().catch(next);
}

export default authMiddleware;
