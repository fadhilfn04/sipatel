/**
 * User Management Guard — aturan keamanan murni & explicit Prisma select
 * untuk mencegah privilege escalation (C1) dan kebocoran hash password (C2).
 */

import { ROLES } from '@/lib/rbac';

/**
 * Explicit Prisma `select` untuk model User — TIDAK PERNAH menyertakan `password`.
 */
export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  country: true,
  timezone: true,
  name: true,
  roleId: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  lastSignInAt: true,
  emailVerifiedAt: true,
  isTrashed: true,
  avatar: true,
  invitedByUserId: true,
  isProtected: true,
} as const;

export const SAFE_USER_WITH_ROLE_SELECT = {
  ...SAFE_USER_SELECT,
  role: true,
} as const;

export interface GuardDecision {
  allowed: boolean;
  status?: 403;
  message?: string;
}

export function isAdminRoleSlug(slug?: string | null): boolean {
  return slug === ROLES.ADMINISTRATOR;
}

/**
 * Validasi aturan keamanan saat memperbarui user (PUT /api/user-management/users/[id]).
 */
export function validateUserRoleUpdate(params: {
  actorId: string;
  actorRoleSlug?: string | null;
  targetUserId: string;
  currentRoleId: string;
  currentRoleSlug?: string | null;
  nextRoleId: string;
  nextRoleSlug?: string | null;
  nextStatus: string;
  otherActiveAdminCount: number;
}): GuardDecision {
  const {
    actorId,
    actorRoleSlug,
    targetUserId,
    currentRoleId,
    currentRoleSlug,
    nextRoleId,
    nextRoleSlug,
    nextStatus,
    otherActiveAdminCount,
  } = params;

  const isSelf = actorId === targetUserId;
  const roleChanged = nextRoleId !== currentRoleId;
  const actorIsAdmin = isAdminRoleSlug(actorRoleSlug);
  const targetIsAdmin = isAdminRoleSlug(currentRoleSlug);
  const nextIsAdmin = isAdminRoleSlug(nextRoleSlug);

  if (isSelf && roleChanged) {
    return {
      allowed: false,
      status: 403,
      message: 'Anda tidak dapat mengubah role akun Anda sendiri.',
    };
  }

  if (nextIsAdmin && !actorIsAdmin) {
    return {
      allowed: false,
      status: 403,
      message: 'Hanya administrator yang dapat menetapkan role administrator.',
    };
  }

  if (targetIsAdmin && !actorIsAdmin) {
    return {
      allowed: false,
      status: 403,
      message: 'Hanya administrator yang dapat mengubah akun administrator.',
    };
  }

  if (targetIsAdmin && (!nextIsAdmin || nextStatus !== 'ACTIVE')) {
    if (otherActiveAdminCount <= 0) {
      return {
        allowed: false,
        status: 403,
        message:
          'Tidak dapat menurunkan peran atau menonaktifkan administrator aktif terakhir.',
      };
    }
  }

  return { allowed: true };
}

/**
 * Validasi aturan keamanan saat membuat user baru (POST /api/user-management/users).
 */
export function validateUserRoleOnCreate(params: {
  actorRoleSlug?: string | null;
  targetRoleSlug?: string | null;
}): GuardDecision {
  if (
    isAdminRoleSlug(params.targetRoleSlug) &&
    !isAdminRoleSlug(params.actorRoleSlug)
  ) {
    return {
      allowed: false,
      status: 403,
      message: 'Hanya administrator yang dapat membuat akun dengan role administrator.',
    };
  }
  return { allowed: true };
}

/**
 * Validasi aturan keamanan saat menghapus/trash user (DELETE /api/user-management/users/[id]).
 */
export function validateUserDeletion(params: {
  actorId: string;
  actorRoleSlug?: string | null;
  targetUserId: string;
  targetIsProtected: boolean;
  targetRoleSlug?: string | null;
  otherActiveAdminCount: number;
}): GuardDecision {
  const {
    actorId,
    actorRoleSlug,
    targetUserId,
    targetIsProtected,
    targetRoleSlug,
    otherActiveAdminCount,
  } = params;

  if (actorId === targetUserId) {
    return {
      allowed: false,
      status: 403,
      message: 'Anda tidak dapat menghapus akun Anda sendiri.',
    };
  }

  if (targetIsProtected) {
    return {
      allowed: false,
      status: 403,
      message: 'Akun sistem yang dilindungi tidak dapat dihapus.',
    };
  }

  const targetIsAdmin = isAdminRoleSlug(targetRoleSlug);
  if (targetIsAdmin && !isAdminRoleSlug(actorRoleSlug)) {
    return {
      allowed: false,
      status: 403,
      message: 'Hanya administrator yang dapat menghapus akun administrator.',
    };
  }

  if (targetIsAdmin && otherActiveAdminCount <= 0) {
    return {
      allowed: false,
      status: 403,
      message: 'Tidak dapat menghapus administrator aktif terakhir.',
    };
  }

  return { allowed: true };
}

/**
 * Validasi penetapan default role (PATCH /api/user-management/roles/[id]/default).
 */
export function validateDefaultRoleChange(params: {
  targetRoleSlug?: string | null;
}): GuardDecision {
  if (isAdminRoleSlug(params.targetRoleSlug)) {
    return {
      allowed: false,
      status: 403,
      message: 'Role administrator tidak boleh dijadikan role default pendaftaran.',
    };
  }
  return { allowed: true };
}
