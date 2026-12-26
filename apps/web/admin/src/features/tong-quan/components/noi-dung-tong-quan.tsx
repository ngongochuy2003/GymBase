import { formatNumber } from '@gymbase/web-shared/lib';
import {
  ClipboardList,
  Dumbbell,
  IdCard,
  MessagesSquare,
  Package,
  Smartphone,
  Target,
  UserPlus,
  Users,
} from 'lucide-react';
import { laTheoTuan, taoCot, type ChiSo } from '../lib/theo-thoi-gian';
import type { GoiDangDung, TongQuan } from '../types';
import { BieuDoCot } from './bieu-do-cot';
import { LuoiSoLieu } from './luoi-so-lieu';
import { ThanhNgang, type DongThanhNgang } from './thanh-ngang';
import { TheChiSo } from './the-chi-so';
import { TheTongQuan } from './the-tong-quan';
import { DanhSachViecUuTien } from './viec-uu-tien';

/** Mỗi chỉ số một biểu đồ riêng vì khác thang đo; màu gắn với chỉ số, không đổi theo thứ tự. */
const BIEU_DO: readonly { chiSo: ChiSo; tieuDe: string; mau: string }[] = [
  { chiSo: 'tai_khoan_moi', tieuDe: 'Tài khoản mới', mau: 'bg-chart-1' },
  { chiSo: 'bai_viet_moi', tieuDe: 'Bài viết mới', mau: 'bg-chart-2' },
  { chiSo: 'check_in', tieuDe: 'Lượt check-in', mau: 'bg-chart-3' },
];

const soVoiKyTruoc = (moi: number, kyTruoc: number, soNgay: number) => {
  const lech = moi - kyTruoc;
  if (lech === 0) return `bằng ${soNgay} ngày trước đó`;
  return `${lech > 0 ? 'tăng' : 'giảm'} ${formatNumber(Math.abs(lech))} so với ${soNgay} ngày trước đó`;
};

function ChiSoChinh({ tongQuan }: { tongQuan: TongQuan }) {
  const { nguoi_dung, pt, lo_trinh, so_ngay } = tongQuan;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <TheChiSo
        nhan="Tổng người dùng"
        giaTri={nguoi_dung.tong}
        ghiChu={`${formatNumber(nguoi_dung.dung_gan_day)} người hoạt động trong 7 ngày qua`}
        icon={Users}
        tone="blue"
        to="/tai-khoan"
      />
      <TheChiSo
        nhan="Huấn luyện viên (PT)"
        giaTri={pt.tong}
        ghiChu={`${formatNumber(pt.da_xac_minh)} đã xác minh, ${formatNumber(pt.cho_duyet)} chờ duyệt`}
        icon={IdCard}
        tone="teal"
        to="/duyet-pt"
      />
      <TheChiSo
        nhan="Học viên đang tập"
        giaTri={lo_trinh.hoc_vien_dang_tap}
        ghiChu={`trong ${formatNumber(lo_trinh.dang_hoat_dong)} lộ trình đang chạy`}
        icon={Dumbbell}
        tone="green"
        to="/lo-trinh?trang_thai=dang_hoat_dong"
      />
      <TheChiSo
        nhan={`Tài khoản mới ${so_ngay} ngày`}
        giaTri={nguoi_dung.moi}
        ghiChu={soVoiKyTruoc(nguoi_dung.moi, nguoi_dung.moi_ky_truoc, so_ngay)}
        icon={UserPlus}
        tone="violet"
        to="/tai-khoan?sort=-ngay_tao"
      />
    </div>
  );
}

const dongNguoiDung = ({ nguoi_dung }: TongQuan): DongThanhNgang[] => [
  { key: 'hoc_vien', nhan: 'Học viên', giaTri: nguoi_dung.hoc_vien },
  { key: 'pt', nhan: 'PT', giaTri: nguoi_dung.pt },
  { key: 'ca_hai', nhan: 'Vừa PT vừa học viên', giaTri: nguoi_dung.ca_hai },
  { key: 'chua_co_ho_so', nhan: 'Chưa tạo hồ sơ', giaTri: nguoi_dung.chua_co_ho_so },
];

const dongGoi = (gois: readonly GoiDangDung[]): DongThanhNgang[] =>
  gois.map((goi) => ({
    key: goi.id,
    nhan: goi.ten,
    giaTri: goi.so_nguoi_dung,
    ghiChu: goi.sap_het_han ? `${formatNumber(goi.sap_het_han)} sắp hết hạn` : undefined,
  }));

/** Phần số liệu của trang tổng quan, vẽ từ một lần gọi API. */
export function NoiDungTongQuan({ tongQuan }: { tongQuan: TongQuan }) {
  const { nguoi_dung, goi_dich_vu, lo_trinh, noi_dung, muc_tieu, thiet_bi, so_ngay } = tongQuan;
  const tenKy = laTheoTuan(tongQuan.theo_ngay.length) ? 'Tuần' : 'Ngày';
  const tongTheoGoi = goi_dich_vu.reduce((tong, goi) => tong + goi.so_nguoi_dung, 0);
  const tongThietBi = thiet_bi.reduce((tong, t) => tong + t.so_luong, 0);
  return (
    <div className="flex flex-col gap-4">
      <ChiSoChinh tongQuan={tongQuan} />

      <div className="grid gap-4 lg:grid-cols-3">
        {BIEU_DO.map(({ chiSo, tieuDe, mau }) => (
          <BieuDoCot
            key={chiSo}
            tieuDe={tieuDe}
            mau={mau}
            tenKy={tenKy}
            cot={taoCot(tongQuan.theo_ngay, chiSo)}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <DanhSachViecUuTien viecs={tongQuan.viec_uu_tien} />
        <TheTongQuan
          tieuDe="Người dùng theo loại"
          icon={Users}
          tone="blue"
          moTa={`Ngoài ${formatNumber(nguoi_dung.quan_tri)} quản trị, ${formatNumber(nguoi_dung.bi_khoa)} đang bị khóa`}
          xemThem={{ to: '/tai-khoan', label: 'Tài khoản' }}
        >
          <ThanhNgang
            dong={dongNguoiDung(tongQuan)}
            tong={nguoi_dung.tong}
            khiTrong="Chưa có tài khoản nào."
          />
        </TheTongQuan>
        <TheTongQuan
          tieuDe="Gói dịch vụ đang dùng"
          icon={Package}
          tone="amber"
          moTa="Số tài khoản theo từng gói"
          xemThem={{ to: '/goi-dich-vu', label: 'Gói dịch vụ' }}
        >
          <ThanhNgang
            dong={dongGoi(goi_dich_vu)}
            tong={tongTheoGoi}
            khiTrong="Chưa có gói dịch vụ nào."
          />
        </TheTongQuan>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <TheTongQuan
          tieuDe="Lộ trình"
          icon={ClipboardList}
          tone="green"
          xemThem={{ to: '/lo-trinh', label: 'Xem' }}
        >
          <LuoiSoLieu
            mucs={[
              { nhan: 'Đang chạy', giaTri: lo_trinh.dang_hoat_dong },
              { nhan: 'Tạm dừng', giaTri: lo_trinh.tam_dung },
              { nhan: 'Hoàn thành', giaTri: lo_trinh.hoan_thanh },
              { nhan: 'Thất bại', giaTri: lo_trinh.that_bai },
              { nhan: `Mới ${so_ngay} ngày`, giaTri: lo_trinh.moi },
            ]}
          />
        </TheTongQuan>
        <TheTongQuan
          tieuDe={`Tương tác ${so_ngay} ngày`}
          icon={MessagesSquare}
          tone="rose"
          xemThem={{ to: '/bai-viet', label: 'Bài viết' }}
        >
          <LuoiSoLieu
            mucs={[
              { nhan: 'Bình luận', giaTri: noi_dung.binh_luan_moi },
              { nhan: 'Lượt thích', giaTri: noi_dung.luot_thich_moi },
              { nhan: 'Tin nhắn', giaTri: noi_dung.tin_nhan_moi },
              { nhan: 'Cuộc gọi', giaTri: noi_dung.cuoc_goi_moi },
              { nhan: 'Kết bạn', giaTri: noi_dung.ket_ban_moi },
              { nhan: 'Bài đang bị ẩn', giaTri: noi_dung.bai_viet_dang_an },
            ]}
          />
        </TheTongQuan>
        <TheTongQuan tieuDe="Mục tiêu tập luyện" icon={Target} tone="violet">
          <ThanhNgang
            dong={muc_tieu.map((m) => ({ key: m.ma, nhan: m.ten, giaTri: m.so_luong }))}
            khiTrong="Chưa có học viên nào chọn mục tiêu."
          />
        </TheTongQuan>
        <TheTongQuan tieuDe="Thiết bị nhận thông báo" icon={Smartphone} tone="teal">
          <ThanhNgang
            dong={thiet_bi.map((t) => ({ key: t.ma, nhan: t.ten, giaTri: t.so_luong }))}
            tong={tongThietBi}
            khiTrong="Chưa có thiết bị nào đăng ký."
          />
        </TheTongQuan>
      </div>
    </div>
  );
}
