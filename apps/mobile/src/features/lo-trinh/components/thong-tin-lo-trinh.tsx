import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import type { useLoiMoi } from '../hooks/use-lo-trinh-cua-toi';
import { ngayNganGon } from '../utils/ngay';
import { AnhDaiDien, AnhVuong } from './anh-nguoi';
import { KhungThe } from './khung-the';
import { TabKeHoach } from './quan-ly/tab-ke-hoach';

/** Dữ liệu một lộ trình mà học viên xem được (lời mời hoặc đang tham gia). */
export type DuLieuLoTrinhXem = NonNullable<ReturnType<typeof useLoiMoi>['duLieu']>;

/** Thẻ đầu: ảnh bìa, tên, PT phụ trách, thời gian và loại lộ trình. Dùng ở chi tiết lời mời và chi tiết lộ trình. */
export function TheThongTinLoTrinh({ loTrinh }: { loTrinh: DuLieuLoTrinhXem['loTrinh'] }) {
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <AnhVuong uri={loTrinh.anhBia} ten={loTrinh.ten} className="h-40 w-full rounded-xl" />
      <Text className="text-xl font-bold">{loTrinh.ten}</Text>
      {loTrinh.pt ? (
        <View className="flex-row items-center gap-2">
          <AnhDaiDien uri={loTrinh.pt.anh} ten={loTrinh.pt.ten} className="size-8" />
          <Text className="flex-1 text-sm">PT {loTrinh.pt.ten}</Text>
        </View>
      ) : null}
      <Text variant="muted" className="text-sm">
        {ngayNganGon(loTrinh.ngayBatDau)} – {ngayNganGon(loTrinh.ngayKetThuc)} ({loTrinh.tongTuan}{' '}
        tuần) • {loTrinh.loai === 'nhom' ? 'Lộ trình nhóm' : 'Lộ trình đơn'}
      </Text>
    </View>
  );
}

/**
 * Các khối nội dung của một lộ trình: lời nhắn từ PT, mục tiêu, kế hoạch ăn và lịch tập (chọn xem từng tuần), theo dõi
 * định kỳ. Chỉ xem; dùng ở chi tiết lời mời và tab Kế hoạch của chi tiết lộ trình.
 */
export function NoiDungLoTrinh({
  duLieu,
  tenMucTieu,
  gopMucTieu = false,
  thuGon = false,
  tuan,
  onDoiTuan,
}: {
  duLieu: DuLieuLoTrinhXem;
  /** Tên mục tiêu tập luyện đã tra từ danh mục. */
  tenMucTieu?: string;
  /** Màn đã có khối mục tiêu ở nơi khác (tab Tiến độ): ở đây chỉ còn phần mô tả, không lặp lại mục tiêu. */
  gopMucTieu?: boolean;
  /** Mỗi bữa ăn, buổi tập là một dòng gọn, bấm mới xem món hoặc bài tập. */
  thuGon?: boolean;
  tuan: number;
  onDoiTuan(tuan: number): void;
}) {
  return (
    <>
      {duLieu.loiNhan ? (
        <KhungThe icon="message" tieuDe="Lời nhắn từ PT">
          <Text className="text-sm leading-5">{duLieu.loiNhan}</Text>
        </KhungThe>
      ) : null}

      {gopMucTieu ? (
        duLieu.ghiChu ? (
          <KhungThe icon="clipboard" tieuDe="Mô tả lộ trình">
            <Text className="text-sm leading-5">{duLieu.ghiChu}</Text>
          </KhungThe>
        ) : null
      ) : tenMucTieu || duLieu.ghiChu ? (
        <KhungThe icon="target" tieuDe="Mục tiêu">
          {tenMucTieu ? <Text className="text-base">{tenMucTieu}</Text> : null}
          {duLieu.ghiChu ? <Text className="text-sm leading-5">{duLieu.ghiChu}</Text> : null}
        </KhungThe>
      ) : null}

      <TabKeHoach
        chiTiet={{ keHoach: duLieu.keHoach, tuanHienTai: tuan }}
        thuGon={thuGon}
        chonTuan={{ soTuan: duLieu.loTrinh.tongTuan, onDoiTuan }}
      />

      <KhungThe icon="scale" tieuDe="Theo dõi định kỳ">
        {duLieu.canMoiTuan ? (
          <Text className="text-sm leading-5">Cân nặng: {duLieu.canMoiTuan} lần mỗi tuần</Text>
        ) : null}
        {duLieu.chuKyAnhTuan ? (
          <Text className="text-sm leading-5">Ảnh cơ thể: {duLieu.chuKyAnhTuan} tuần một lần</Text>
        ) : null}
        {!duLieu.canMoiTuan && !duLieu.chuKyAnhTuan ? (
          <Text className="text-sm leading-5">Không theo dõi định kỳ.</Text>
        ) : null}
      </KhungThe>
    </>
  );
}
