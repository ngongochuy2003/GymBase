import { Outlet } from 'react-router';
import anhPhongTap from '@/assets/phong-tap.jpg';
import { Logo } from '@/core/components/logo';

/** Khung của các màn chưa đăng nhập: ảnh phòng tập phủ kín, lời giới thiệu bên trái, thẻ nhập bên phải. */
export function AuthLayout() {
  return (
    <main className="relative isolate grid min-h-screen items-center gap-8 px-4 py-10 sm:px-10 lg:grid-cols-[1.1fr_1fr] lg:px-20">
      <img
        src={anhPhongTap}
        alt=""
        className="absolute inset-0 -z-20 size-full object-cover object-[50%_25%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-sidebar/95 via-sidebar/75 to-sidebar/40"
      />
      <div className="flex flex-col gap-4 text-sidebar-foreground">
        <Logo />
        <p className="max-w-lg text-balance text-3xl font-semibold leading-tight text-white lg:mt-4 lg:text-5xl lg:leading-tight">
          Quản lý cộng đồng tập luyện
        </p>
        <p className="hidden max-w-md lg:block">
          Duyệt PT, kiểm duyệt nội dung và hỗ trợ người dùng.
        </p>
      </div>
      <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl sm:p-8 lg:justify-self-end">
        <Outlet />
      </div>
    </main>
  );
}
