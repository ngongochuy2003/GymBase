import { formatNumber } from '@gymbase/web-shared/lib';
import { DescriptionList } from '@gymbase/web-shared/components';
import { Badge, Button, Card } from '@gymbase/web-shared/ui';
import type { GoiDichVu } from '../types';

const hienHanMuc = (giaTri: number | null, donVi: string) =>
  giaTri === null ? 'Không giới hạn' : `${formatNumber(giaTri)} ${donVi}`;

/** Gói mặc định áp cho ai chưa được gán gói, nên không có con số "đang dùng" riêng. */
function SoNguoiDung({ goi }: { goi: GoiDichVu }) {
  if (goi.mac_dinh) {
    return (
      <p className="text-sm text-muted-foreground">
        Áp dụng cho mọi tài khoản chưa được gán gói khác.
      </p>
    );
  }
  return (
    <p>
      <span className="text-3xl font-semibold">{formatNumber(goi.so_nguoi_dung)}</span>
      <span className="ml-2 text-sm text-muted-foreground">tài khoản đang dùng</span>
      {goi.sap_het_han > 0 && (
        <span className="block text-sm text-warning-strong">
          {formatNumber(goi.sap_het_han)} tài khoản sắp hết hạn
        </span>
      )}
    </p>
  );
}

type Props = { goi: GoiDichVu; onSua(): void; onXemTaiKhoan(): void };

export function TheGoi({ goi, onSua, onXemTaiKhoan }: Props) {
  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{goi.ten}</h2>
          <p className="text-sm text-muted-foreground">Mã {goi.ma}</p>
        </div>
        {goi.mac_dinh && <Badge variant="info">Mặc định</Badge>}
      </div>
      <SoNguoiDung goi={goi} />
      <DescriptionList
        className="sm:grid-cols-[1fr_auto]"
        items={[
          { label: 'PT quản lý', value: hienHanMuc(goi.so_lo_trinh_pt_toi_da, 'lộ trình') },
          {
            label: 'Học viên tự tạo',
            value: hienHanMuc(goi.so_lo_trinh_tu_tao_toi_da, 'lộ trình'),
          },
          { label: 'Độ dài tự tạo', value: hienHanMuc(goi.so_tuan_tu_tao_toi_da, 'tuần') },
        ]}
      />
      <div className="mt-auto flex flex-wrap gap-2">
        <Button variant="outline" onClick={onSua}>
          Sửa hạn mức
        </Button>
        {!goi.mac_dinh && (
          <Button variant="ghost" onClick={onXemTaiKhoan}>
            Xem tài khoản
          </Button>
        )}
      </div>
    </Card>
  );
}
