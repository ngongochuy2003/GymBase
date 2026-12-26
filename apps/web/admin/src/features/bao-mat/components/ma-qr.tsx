import { useMemo } from 'react';
import { encode } from 'uqr';

/** Vẽ mã QR ngay trong trình duyệt: khóa bí mật không được gửi tới dịch vụ tạo ảnh bên ngoài. */
export function MaQr({ noiDung }: { noiDung: string }) {
  const { size, path } = useMemo(() => {
    const qr = encode(noiDung, { border: 2 });
    const o = qr.data.flatMap((hang, y) =>
      hang.flatMap((den, x) => (den ? [`M${x} ${y}h1v1h-1z`] : [])),
    );
    return { size: qr.size, path: o.join('') };
  }, [noiDung]);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="Mã QR để thêm GymBase vào ứng dụng xác thực"
      className="size-52 rounded-lg border border-border bg-white text-black"
      shapeRendering="crispEdges"
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}
