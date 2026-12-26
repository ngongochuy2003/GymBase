import { createAuthRuntime, type AuthUser } from '@gymbase/web-shared/auth';
import { env } from './env';

/** Vai trò hệ thống được vào app quản trị; khớp `AppRoles.Admin` của backend. */
const ADMIN_ROLE = 'Admin';

/** Client HTTP, API xác thực và token của app quản trị. Phiên tách riêng với app người dùng. */
export const authRuntime = createAuthRuntime({ apiBaseUrl: env.apiBaseUrl, appId: 'admin' });

/** Client có xác thực của kênh `/api/v1/web`; mọi feature gọi API qua đây. */
export const apiClient = authRuntime.client;

/** Chỉ để dẫn người dùng đi đúng chỗ; backend vẫn kiểm tra vai trò ở từng request. */
export const canAccessAdmin = (user: AuthUser) => user.vai_tro === ADMIN_ROLE;
