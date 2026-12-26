import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { ApiError } from '../api/api-error';
import type { AuthRuntime } from './runtime';
import type { AuthUser, LoginInput } from './types';

export type Session = {
  status: 'loading' | 'guest' | 'authenticated';
  user: AuthUser | null;
  /** Ném `ApiError` khi không thành công; mã `AUTH_TOTP_REQUIRED` nghĩa là phải nhập thêm mã hai lớp. */
  signIn(input: LoginInput): Promise<AuthUser>;
  /** Đọc lại thông tin của chính mình sau khi đổi (ví dụ vừa bật đăng nhập hai lớp). */
  reload(): Promise<void>;
  signOut(): Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

type Props = PropsWithChildren<{
  runtime: AuthRuntime;
  /**
   * Ai được dùng app này (ví dụ app quản trị chỉ nhận Admin). Chỉ để dẫn người dùng đi đúng chỗ:
   * backend vẫn kiểm tra quyền ở từng request.
   */
  canAccess?: (user: AuthUser) => boolean;
  accessDeniedMessage?: string;
}>;

const allowEveryone = () => true;

export function SessionProvider({
  runtime,
  canAccess = allowEveryone,
  accessDeniedMessage = 'Tài khoản không có quyền truy cập.',
  children,
}: Props) {
  const { authApi, tokens } = runtime;
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  /** Thu hồi phiên trên server khi còn token rồi xóa token ở máy; mất mạng vẫn đăng xuất cục bộ. */
  const endSession = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* Phiên trên server tự hết hạn; phía máy vẫn phải sạch. */
    } finally {
      tokens.clear();
      setUser(null);
    }
  }, [authApi, tokens]);

  useEffect(() => {
    let active = true;
    const unsubscribe = tokens.onSignedOut(() => {
      if (active) setUser(null);
    });
    void (async () => {
      try {
        if (!tokens.hasSession()) return;
        const current = await authApi.me();
        if (!active) return;
        if (canAccess(current)) setUser(current);
        else await endSession();
      } catch {
        /* 401 đã được client xử lý (xóa phiên); lỗi mạng thì giữ token, tải lại trang sẽ khôi phục. */
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [authApi, tokens, canAccess, endSession]);

  const signIn = useCallback(
    async (input: LoginInput) => {
      const result = await authApi.login({ ...input, email: input.email.trim().toLowerCase() });
      tokens.save(result);
      if (!canAccess(result.user)) {
        await endSession();
        throw new ApiError(accessDeniedMessage, 403, 'FORBIDDEN');
      }
      setUser(result.user);
      return result.user;
    },
    [authApi, tokens, canAccess, accessDeniedMessage, endSession],
  );

  const reload = useCallback(async () => setUser(await authApi.me()), [authApi]);

  const session = useMemo<Session>(
    () => ({
      status: !ready ? 'loading' : user ? 'authenticated' : 'guest',
      user,
      signIn,
      signOut: endSession,
      reload,
    }),
    [ready, user, signIn, endSession, reload],
  );

  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession phải được dùng bên trong SessionProvider.');
  return session;
}
