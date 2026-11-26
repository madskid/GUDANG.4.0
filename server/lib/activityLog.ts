import { prisma } from './prisma.js';
import type { AuthRequest } from '../middleware/auth.js';

export type ActivityAction = 'LOGIN' | 'LOGOUT' | 'CREATE' | 'UPDATE' | 'DELETE';
export type ActivityEntity =
  | 'AUTH'
  | 'GOODS'
  | 'TRANSACTION'
  | 'EQUIPMENT'
  | 'VEHICLE'
  | 'TECHNICIAN'
  | 'USER'
  | 'COMPANY';

interface LogActivityParams {
  req?: AuthRequest;
  action: ActivityAction;
  entity: ActivityEntity;
  description: string;
  /** Override the admin/user id (e.g. login has no authenticated request yet). */
  adminId?: string;
  /** Override the username. */
  username?: string;
  /** Override the company the activity belongs to (e.g. superadmin acting on a branch). */
  companyId?: string | null;
}

/**
 * Write an activity log entry. Never throws: logging failures must not break
 * the main operation.
 */
export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    const adminId = params.adminId ?? params.req?.user?.id ?? 'system';

    let username = params.username ?? params.req?.user?.username;
    if (!username && adminId !== 'system') {
      const actor = await prisma.user.findUnique({
        where: { id: adminId },
        select: { username: true },
      });
      username = actor?.username;
    }

    const companyId =
      params.companyId !== undefined
        ? params.companyId
        : (params.req?.user?.companyId ?? null);

    await prisma.activityLog.create({
      data: {
        adminId,
        username: username ?? 'system',
        companyId,
        action: params.action,
        entity: params.entity,
        description: params.description,
      },
    });
  } catch (error) {
    console.error('Failed to write activity log:', error);
  }
}
