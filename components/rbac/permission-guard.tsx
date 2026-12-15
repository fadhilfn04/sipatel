/**
 * PermissionGuard Component
 * Wrap components to conditionally render based on permissions
 */

'use client';

import { ReactNode, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useHasPermission } from '@/lib/hooks/use-rbac';
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from '@/lib/rbac';
import type { User } from '@/app/models/user';

interface PermissionGuardProps {
  children: ReactNode;
  permission?: string;
  permissions?: string[];
  type?: 'any' | 'all';
  fallback?: ReactNode;
  redirectTo?: string;
}

export function PermissionGuard({
  children,
  permission,
  permissions,
  type = 'any',
  fallback = null,
}: PermissionGuardProps) {
  const { data: session } = useSession();

  const hasAccess = useMemo(() => {
    const user = (session?.user as unknown as User | null) ?? null;

    if (permission) {
      return hasPermission(user, permission);
    }

    if (permissions && permissions.length > 0) {
      return type === 'all'
        ? hasAllPermissions(user, permissions)
        : hasAnyPermission(user, permissions);
    }

    return true;
  }, [session, permission, permissions, type]);

  if (!hasAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

/**
 * Higher-Order Component version
 */
export function withPermission<P extends object>(
  Component: React.ComponentType<P>,
  requiredPermission: string,
) {
  return function PermissionComponent(props: P) {
    const hasAccess = useHasPermission(requiredPermission);

    if (!hasAccess) {
      return null;
    }

    return <Component {...props} />;
  };
}
