import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { safeRedirectPath } from '../lib/safe-redirect';
import { useSession } from './session';

type GuardProps = {
  /** Hiện trong lúc khôi phục phiên. */
  fallback: ReactNode;
};

type LocationState = { from?: unknown } | null;

/** Bọc các route cần đăng nhập: khách bị đưa về `loginPath`, kèm đường dẫn đang mở để quay lại sau. */
export function RequireAuth({ fallback, loginPath }: GuardProps & { loginPath: string }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return fallback;
  if (status === 'guest') {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to={loginPath} replace state={{ from }} />;
  }
  return <Outlet />;
}

/** Bọc các route chỉ dành cho khách (đăng nhập): đã có phiên thì quay lại nơi định mở, hoặc `homePath`. */
export function GuestOnly({ fallback, homePath }: GuardProps & { homePath: string }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return fallback;
  if (status === 'authenticated') {
    const from = (location.state as LocationState)?.from;
    return <Navigate to={safeRedirectPath(from, homePath)} replace />;
  }
  return <Outlet />;
}
