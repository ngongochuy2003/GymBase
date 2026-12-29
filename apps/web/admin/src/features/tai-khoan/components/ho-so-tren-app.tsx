import { DescriptionList, ErrorView, LoadingView } from '@gymbase/web-shared/components';
import { formatDate, formatNumber, formatRelative } from '@gymbase/web-shared/lib';
import { Badge, Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { NhanBadge } from '@/core/components/nhan-badge';
import { LOAI_NGUOI_DUNG, TRANG_THAI_XAC_MINH } from '@/core/nhan-chung';
import { formatHanGoi, GanGoiDialog } from '@/features/goi-dich-vu';
import { useHoSoTaiKhoan } from '../hooks/use-tai-khoan';
import type { GoiCuaTaiKhoan, HoSoTaiKhoan, TaiKhoan, ThietBi } from '../types';
import { KhoiChiTiet } from './khoi-chi-tiet';

const TEN_NEN_TANG: Record<string, string> = { ios: 'iOS', android: 'Android' };
const LOAI_HOC_VIEN = 'hoc_vien';

function ThongTinHoSo({ taiKhoan, hoSo }: { taiKhoan: TaiKhoan; hoSo: HoSoTaiKhoan }) {
  const { ho_so } = hoSo;
  const laPt = ho_so !== null && ho_so.loai_nguoi_dung !== LOAI_HOC_VIEN;
  return (
    <KhoiChiTiet tieuDe="Hồ sơ trên app">
      {ho_so ? (
        <DescriptionList
          items={[
            { label: 'Tên hiển thị', value: ho_so.ten_hien_thi },
            { label: 'Tên người dùng', value: ho_so.ten_nguoi_dung },
            {
              label: 'Loại',
              value: <NhanBadge bo={LOAI_NGUOI_DUNG} value={ho_so.loai_nguoi_dung} />,
            },
            ...(laPt && ho_so.trang_thai_xac_minh
              ? [
                  {
                    label: 'Xác minh PT',
                    value: (
                      <span className="flex items-center gap-3">
                        <NhanBadge bo={TRANG_THAI_XAC_MINH} value={ho_so.trang_thai_xac_minh} />
                        <Link
                          to={`/duyet-pt?chon=${taiKhoan.id}`}
                          className="text-primary-dark hover:underline"
                        >
                          Xem hồ sơ PT
                        </Link>
                      </span>
                    ),
                  },
                ]
              : []),
            { label: 'Khu vực', value: ho_so.khu_vuc },
            { label: 'Giới thiệu', value: ho_so.gioi_thieu },
          ]}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Người này chưa tạo hồ sơ trên app.</p>
      )}
      <DescriptionList
        className="border-t border-border pt-4"
        items={[
          { label: 'Bài viết', value: formatNumber(hoSo.so_bai_viet) },
          { label: 'Bạn bè', value: formatNumber(hoSo.so_ban_be) },
          { label: 'Lộ trình đang dạy', value: formatNumber(hoSo.so_lo_trinh_quan_ly) },
          { label: 'Lộ trình tham gia', value: formatNumber(hoSo.so_lo_trinh_tham_gia) },
          { label: 'Bị báo cáo', value: `${formatNumber(hoSo.so_lan_bi_bao_cao)} lần` },
        ]}
      />
    </KhoiChiTiet>
  );
}

const thoiHanGoi = ({ ngay_bat_dau, ngay_ket_thuc }: GoiCuaTaiKhoan) => {
  if (!ngay_bat_dau) return 'Gói mặc định';
  const batDau = `Từ ${formatDate(ngay_bat_dau)}`;
  return ngay_ket_thuc
    ? `${batDau} đến hết ${formatHanGoi(ngay_ket_thuc)}`
    : `${batDau}, không hạn`;
};

function GoiDaDung({ taiKhoan, gois }: { taiKhoan: TaiKhoan; gois: readonly GoiCuaTaiKhoan[] }) {
  const [dangGan, setDangGan] = useState(false);
  return (
    <KhoiChiTiet
      tieuDe="Gói dịch vụ"
      hanhDong={
        !taiKhoan.ngay_xoa && (
          <Button variant="outline" size="sm" onClick={() => setDangGan(true)}>
            Đổi gói
          </Button>
        )
      }
    >
      <ul className="-my-3 divide-y divide-border text-sm">
        {gois.map((goi) => (
          <li
            key={`${goi.ma}-${goi.ngay_bat_dau}`}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div>
              <p className="font-medium">{goi.ten}</p>
              <p className="text-muted-foreground">{thoiHanGoi(goi)}</p>
            </div>
            {goi.dang_dung && <Badge variant="success">Đang dùng</Badge>}
          </li>
        ))}
      </ul>
      {dangGan && (
        <GanGoiDialog
          taiKhoan={{ id: taiKhoan.id, ten: taiKhoan.ho_ten }}
          onClose={() => setDangGan(false)}
        />
      )}
    </KhoiChiTiet>
  );
}

function ThietBiNhanThongBao({ thietBis }: { thietBis: readonly ThietBi[] }) {
  return (
    <KhoiChiTiet tieuDe="Thiết bị nhận thông báo">
      {thietBis.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có thiết bị nào đăng ký.</p>
      ) : (
        <ul className="-my-3 divide-y divide-border text-sm">
          {thietBis.map((thietBi) => (
            <li key={thietBi.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{TEN_NEN_TANG[thietBi.nen_tang] ?? thietBi.nen_tang}</p>
                <p className="text-muted-foreground">
                  Dùng {formatRelative(thietBi.ngay_hoat_dong_cuoi)}
                </p>
              </div>
              {!thietBi.dang_hoat_dong && <Badge>Đã tắt</Badge>}
            </li>
          ))}
        </ul>
      )}
    </KhoiChiTiet>
  );
}

/** Hồ sơ, gói và thiết bị của tài khoản, lấy bằng một lần gọi API. */
export function HoSoTrenApp({ taiKhoan }: { taiKhoan: TaiKhoan }) {
  const { data: hoSo, error, refetch } = useHoSoTaiKhoan(taiKhoan.id);
  if (!hoSo) {
    return (
      <KhoiChiTiet tieuDe="Hồ sơ trên app">
        {error ? <ErrorView error={error} onRetry={() => void refetch()} /> : <LoadingView />}
      </KhoiChiTiet>
    );
  }
  return (
    <>
      <ThongTinHoSo taiKhoan={taiKhoan} hoSo={hoSo} />
      <GoiDaDung taiKhoan={taiKhoan} gois={hoSo.goi} />
      <ThietBiNhanThongBao thietBis={hoSo.thiet_bi} />
    </>
  );
}
