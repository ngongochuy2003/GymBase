import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/text';
import { moMan } from '@/shared/navigation';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { Rise } from '@/shared/motion';
import type { TienDoLoTrinh } from '../types';
import { KhoiAnhMoc, KhoiCanNang, KhoiChiSo, KhoiDanhGiaPt, KhoiMucTieu } from './chi-tiet-tien-do';

/**
 * Nội dung tab Tiến độ, dùng chung cho học viên (HV-02) và PT (PT-03): khối mục tiêu, biểu đồ cân nặng, ba chỉ số, ảnh cơ
 * thể theo mốc, đánh giá của PT. Khối nào chưa có dữ liệu thì ẩn. Bấm "Chi tiết", ô chỉ số hay "Xem tất cả" thì mở màn
 * riêng (HV-07a, HV-07c, HV-07b); PT xem một thành viên thì truyền `hocVienId` để các màn đó đọc đúng người. Các khối trồi
 * lên lần lượt (cách nhau 90ms); số đếm và biểu đồ chạy bên trong từng khối.
 */
export function NoiDungTienDo({
  du,
  loTrinhId,
  hocVienId,
  anTen = true,
  daDong = false,
}: {
  du: TienDoLoTrinh;
  loTrinhId?: string;
  /** Bỏ trống là của người đang đăng nhập. */
  hocVienId?: string;
  /** Màn đã có thẻ đầu ghi tên lộ trình nên khối mục tiêu không nhắc lại tên. */
  anTen?: boolean;
  daDong?: boolean;
}) {
  const router = useRouter();
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);
  const coSoLieu =
    du.canNang.length > 0 ||
    du.buoiTap.tong + du.buaAn.tong > 0 ||
    du.anhMoc.length > 0 ||
    du.danhGia !== undefined;
  const params = { id: loTrinhId, hocVienId };

  return (
    <>
      <Rise>
        <KhoiMucTieu
          loTrinh={du}
          anTen={anTen}
          daDong={daDong}
          tenMucTieu={danhMuc.items('muc_tieu_tap_luyen').find((m) => m.ma === du.maMucTieu)?.ten}
          canNangHienTai={du.canNang.at(-1)?.kg}
        />
      </Rise>
      {!coSoLieu ? (
        <Text variant="muted" className="text-center text-sm">
          Chưa có số liệu tiến độ.
        </Text>
      ) : (
        <>
          {du.canNang.length > 0 ? (
            <Rise delay={90}>
              <KhoiCanNang
                diem={du.canNang}
                donVi="kg"
                onMoChiTiet={() => moMan(router, { pathname: '/chi-tiet-can-nang', params })}
              />
            </Rise>
          ) : null}
          <Rise delay={180}>
            <KhoiChiSo
              buoiTap={du.buoiTap}
              buaAn={du.buaAn}
              tuanThu={du.tuanThu}
              onMoLichSu={(loai) =>
                moMan(router, { pathname: '/lich-su-check-in', params: { ...params, loai } })
              }
            />
          </Rise>
          {du.anhMoc.length > 0 ? (
            <Rise delay={270}>
              <KhoiAnhMoc
                anh={du.anhMoc}
                onXemTatCa={() => moMan(router, { pathname: '/anh-theo-moc', params })}
              />
            </Rise>
          ) : null}
          {du.danhGia ? (
            <Rise delay={360}>
              <KhoiDanhGiaPt danhGia={du.danhGia} />
            </Rise>
          ) : null}
          {hocVienId && du.soAnhAn > 0 ? (
            <View>
              <Text variant="muted" className="px-1 text-xs">
                {du.soAnhAn} ảnh để chế độ Chỉ mình tôi nên không hiện ở đây.
              </Text>
            </View>
          ) : null}
        </>
      )}
    </>
  );
}
