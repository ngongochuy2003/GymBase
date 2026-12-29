import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { ApiError, maKhangCaoCua } from '../api/api-error';
import {
  authApi,
  authRuntime,
  type RegisterInput,
  type XoaTaiKhoanInput,
} from '../api/auth-api';
import { xoaCacheAnh } from '@/shared/file/image-cache';
import { huyTatCaNhacGioAsync } from '@/shared/notifications/nhac-gio';
import { goThietBiAsync } from '@/shared/notifications/thiet-bi';
import { userStorage } from '../storage/user-storage';
import { lichSuTimKiem } from '../storage/lich-su-tim-kiem';
import { googleSignIn } from './google-sign-in';
import type { AuthResult, AuthUser } from './types';

type Session = {
  status: 'loading' | 'guest' | 'authenticated';
  user: AuthUser | null;
  /** Đăng nhập bằng email và mật khẩu; ném `ApiError` khi không thành công. */
  signIn(email: string, password: string): Promise<AuthResult>;
  /** Đăng nhập hoặc đăng ký bằng ID token của Google; ném `ApiError` khi không thành công. */
  signInWithGoogle(idToken: string): Promise<AuthResult>;
  /** Đăng ký bằng mật khẩu, không có phiên (người dùng đăng nhập sau); ném `ApiError` khi không thành công. */
  register(input: RegisterInput): Promise<AuthUser>;
  /** Người dùng bấm một trong hai nút của màn onboarding: ghi lên server rồi tắt cờ lần đầu của phiên. */
  completeOnboarding(): Promise<void>;
  signOut(): Promise<void>;
  /** Xóa vĩnh viễn tài khoản rồi dọn phiên trên máy; ném `ApiError` và giữ phiên khi không thành công. */
  xoaTaiKhoan(input: XoaTaiKhoanInput): Promise<void>;
  /** Có giá trị khi vừa biết tài khoản bị khóa; dùng để xem tình trạng và gửi kháng cáo. */
  maKhangCao: string | null;
  dongKhangCao(): void;
};
const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);
  const [maKhangCao, setMaKhangCao] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    authRuntime.setOnSignedOut(() => {
      // Server thu hồi phiên (hết hạn, đăng xuất nơi khác): cũng phải hủy nhắc, không chỉ khi bấm đăng xuất.
      void huyTatCaNhacGioAsync().catch(() => undefined);
      if (active) {
        void userStorage.clear();
        setUser(null);
      }
    });
    authRuntime.setOnLocked((ma) => {
      if (active) setMaKhangCao(ma);
    });
    void (async () => {
      try {
        const tokens = await authRuntime.reload();
        if (tokens) {
          const cachedUser = await userStorage.read();
          if (cachedUser && active) {
            setUser(cachedUser);
          }
          try {
            const current = await authApi.me();
            if (active) {
              setUser(current);
              await userStorage.write(current);
            }
          } catch (err: unknown) {
            // Client thường đã tự xử lý 401 (refresh, rồi xóa phiên); giữ nhánh này làm lớp bảo vệ.
            if (err instanceof ApiError && err.status === 401) {
              await authRuntime.clear();
              await userStorage.clear();
              if (active) setUser(null);
            }
            /* Lỗi mạng tạm thời, nếu đã có cachedUser thì giữ phiên */
          }
        }
      } catch {
        /* Không khôi phục được phiên: coi như khách. */
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
      authRuntime.setOnSignedOut(() => {});
      authRuntime.setOnLocked(() => {});
    };
  }, []);

  /** Lưu token và chuyển sang trạng thái đã đăng nhập; `user.is_dang_nhap_lan_dau` quyết định có hiện onboarding không. */
  const startSession = useCallback(async (result: AuthResult) => {
    await authRuntime.save({
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
    });
    setUser(result.user);
    await userStorage.write(result.user);
    return result;
  }, []);

  /** Đăng nhập bị từ chối vì khóa thì nhớ mã kháng cáo rồi ném tiếp cho màn hình. */
  const nhoMaKhoa = useCallback((error: unknown): never => {
    const ma = maKhangCaoCua(error);
    if (ma) setMaKhangCao(ma);
    throw error;
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) =>
      startSession(
        await authApi
          .login({ email: email.trim().toLowerCase(), mat_khau: password })
          .catch(nhoMaKhoa),
      ),
    [startSession, nhoMaKhoa],
  );

  const register = useCallback(
    async (input: RegisterInput) =>
      authApi.register({
        ...input,
        ho_ten: input.ho_ten.trim(),
        email: input.email.trim().toLowerCase(),
        ...(input.so_dien_thoai ? { so_dien_thoai: input.so_dien_thoai.trim() } : {}),
      }),
    [],
  );

  const signInWithGoogle = useCallback(
    async (idToken: string) =>
      startSession(await authApi.google({ id_token: idToken }).catch(nhoMaKhoa)),
    [startSession, nhoMaKhoa],
  );

  const dongKhangCao = useCallback(() => setMaKhangCao(null), []);

  const completeOnboarding = useCallback(async () => {
    try {
      const updated = await authApi.hoanTatDangNhapLanDau();
      setUser(updated);
      await userStorage.write(updated);
    } catch {
      // Không chặn người dùng khi mất mạng: vào app bình thường, lần mở sau server vẫn báo lần đầu nên onboarding hiện lại.
      setUser((current) => (current ? { ...current, is_dang_nhap_lan_dau: false } : current));
    }
  }, []);

  /** Đưa máy về trạng thái chưa đăng nhập: không để lại token, lịch nhắc, lịch sử tìm kiếm, ảnh riêng tư. */
  const donPhienTrenMay = useCallback(async () => {
    setUser(null);
    // Hủy sau khi đã gỡ nhóm đã đăng nhập: nhắc lọt vào trong lúc chờ mạng trước đó cũng bị dọn.
    await huyTatCaNhacGioAsync().catch(() => undefined);
    await authRuntime.clear();
    await userStorage.clear();
    await lichSuTimKiem.xoaHet();
    // Máy dùng chung: không để ảnh riêng tư của người vừa đăng xuất nằm lại trong cache.
    await xoaCacheAnh();
    await googleSignIn.signOut();
  }, []);

  const signOut = useCallback(async () => {
    try {
      // Máy dùng chung: hủy các nhắc ăn, nhắc tập đã đặt trên máy để người kế tiếp không nhận nhắc theo lịch của người trước.
      await huyTatCaNhacGioAsync().catch(() => undefined);
      // Gỡ token push của máy này khi còn phiên, để người dùng kế tiếp không nhận thông báo của người trước; mất mạng thì bỏ qua.
      await goThietBiAsync().catch(() => undefined);
      // Thu hồi phiên trên server khi còn token; mất mạng thì vẫn đăng xuất cục bộ.
      await authApi.logout().catch(() => undefined);
    } finally {
      await donPhienTrenMay();
    }
  }, [donPhienTrenMay]);

  const xoaTaiKhoan = useCallback(
    async (input: XoaTaiKhoanInput) => {
      // Server tự gỡ token push và thu hồi phiên, nên xóa xong chỉ còn dọn trên máy.
      await authApi.xoaTaiKhoan(input);
      await donPhienTrenMay();
    },
    [donPhienTrenMay],
  );

  const value = useMemo<Session>(
    () => ({
      status: !ready ? 'loading' : user ? 'authenticated' : 'guest',
      user,
      signIn,
      signInWithGoogle,
      register,
      completeOnboarding,
      signOut,
      xoaTaiKhoan,
      maKhangCao,
      dongKhangCao,
    }),
    [
      ready,
      user,
      signIn,
      signInWithGoogle,
      register,
      completeOnboarding,
      signOut,
      xoaTaiKhoan,
      maKhangCao,
      dongKhangCao,
    ],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession requires SessionProvider');
  return session;
}

export function useOptionalSession() {
  return useContext(SessionContext);
}
