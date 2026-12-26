import { GuestOnly, RequireAuth } from '@gymbase/web-shared/auth';
import { FullPageLoading } from '@gymbase/web-shared/components';
import { createBrowserRouter, Navigate } from 'react-router';
import { AdminLayout } from './layouts/admin-layout';
import { AuthLayout } from './layouts/auth-layout';
import { HOME_PATH, LOGIN_PATH, NAV_ITEMS } from './navigation';
import { NotFoundPage } from './pages/not-found-page';
import { RouteErrorPage } from './pages/route-error-page';

const loading = <FullPageLoading />;

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    HydrateFallback: FullPageLoading,
    children: [
      {
        element: <GuestOnly fallback={loading} homePath={HOME_PATH} />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              {
                path: LOGIN_PATH,
                lazy: async () => ({ Component: (await import('@/features/auth')).LoginPage }),
              },
            ],
          },
        ],
      },
      {
        element: <RequireAuth fallback={loading} loginPath={LOGIN_PATH} />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { index: true, element: <Navigate to={HOME_PATH} replace /> },
              ...NAV_ITEMS.map(({ path, load }) => ({ path, lazy: load })),
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
