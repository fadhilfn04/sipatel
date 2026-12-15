/**
 * Client-side page protection component
 * Wrap pages that require specific permissions
 */

'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
} from '@/lib/rbac';
import type { User } from '@/app/models/user';

interface PageGuardProps {
  children: React.ReactNode;
  permission?: string;
  permissions?: string[];
  type?: 'any' | 'all';
  fallback?: React.ReactNode;
}

export function PageGuard({
  children,
  permission,
  permissions,
  type = 'any',
  fallback = null,
}: PageGuardProps) {
  const router = useRouter();
  const { data: session, status } = useSession();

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

  useEffect(() => {
    if (status !== 'loading' && !hasAccess) {
      router.push('/unauthorized');
    }
  }, [status, hasAccess, router]);

  if (status === 'loading' || !hasAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

/**
 * Higher-order component for page protection
 */
export function withPagePermission<P extends object>(
  Component: React.ComponentType<P>,
  requiredPermission: string,
) {
  return function ProtectedPage(props: P) {
    return (
      <PageGuard permission={requiredPermission}>
        <Component {...props} />
      </PageGuard>
    );
  };
}
