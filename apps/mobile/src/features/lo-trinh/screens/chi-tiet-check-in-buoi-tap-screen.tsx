import { Image, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { thanhKeHoachBuoiTap, thanhTrangThaiDuyet } from '../api/lo-trinh-api';
import { DauManCheckIn } from '../components/check-in-bua-an';
import { DanhSachBaiTap, KET_QUA_BUOI_TAP, TheBuoiTap } from '../components/check-in-buoi-tap';
import { KhoiDanhGiaPt } from '../components/chi-tiet-tien-do';
import { KetQuaCheckIn } from '../components/ket-qua-check-in';
import { KhungThe } from '../components/khung-the';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useCheckIn } from '../hooks/use-check-in';
import { useToastCheckIn } from '../hooks/use-toast-check-in';
import type { TrangThaiBuoiTap } from '../types';
import { gioVietNam, homNayVietNam } from '../utils/ngay';

/**
 * Chi tiết check-in buổi tập đã gửi: thẻ buổi tập theo kế hoạch lúc gửi, kết quả (Đã tập, Tập một phần hoặc Nghỉ tập),
 * nhận xét của PT, các bài đã tick, ảnh và ghi chú. Học viên chỉnh sửa được khi check-in chờ duyệt hoặc cần bổ sung; sau
 * khi PT duyệt thì ẩn nút sửa (N13, cùng quy tắc với bữa ăn).
 */
// TODO(ROUTE): chưa có bản thiết kế cho check-in buổi tập đã gửi (luong-man-hinh.md, HV-06: "chưa có thiết kế cho trạng
//   thái PT đã đánh giá buổi tập"); màn này dựng theo khuôn chi tiết check-in bữa ăn.
export function ChiTietCheckInBuoiTapScreen({ checkInId }: { checkInId?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const query = useCheckIn(checkInId);
  const checkIn = query.data?.loai === 'buoi_tap' ? query.data : undefined;
  const keHoach =
    checkIn && thanhKeHoachBuoiTap({ ...checkIn.ke_hoach, ten: checkIn.ke_hoach.tieu_de });
  const trangThaiDuyet = checkIn && thanhTrangThaiDuyet(checkIn.trang_thai);
  const toast = useToastCheckIn();

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {checkIn && keHoach && trangThaiDuyet ? (
        <>
          <DauManCheckIn
            tieuDe="Check-in buổi tập"
            phuDe={`Lộ trình: ${checkIn.ten_lo_trinh}`}
            onQuayLai={() => router.back()}
          />
          <ScrollView
            className="flex-1"
            contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4 pb-6"
          >
            <TheBuoiTap keHoach={keHoach} />

            <KetQuaCheckIn
              kieu={KET_QUA_BUOI_TAP[checkIn.ket_qua as TrangThaiBuoiTap].kieu}
              tieuDe={KET_QUA_BUOI_TAP[checkIn.ket_qua as TrangThaiBuoiTap].nhan}
              tieuDeDaDuyet="Buổi tập đã được duyệt"
              moTa={`${KET_QUA_BUOI_TAP[checkIn.ket_qua as TrangThaiBuoiTap].moTa} • gửi lúc ${gioVietNam(checkIn.gui_luc)}`}
              trangThaiDuyet={trangThaiDuyet}
            />

            {checkIn.danh_gia ? (
              <KhoiDanhGiaPt
                danhGia={{
                  pt: { id: '', ten: checkIn.danh_gia.ten_nguoi_danh_gia },
                  noiDung: checkIn.danh_gia.nhan_xet ?? '',
                  thoiDiem: gioVietNam(checkIn.danh_gia.ngay_danh_gia),
                }}
                tieuDe={
                  trangThaiDuyet === 'can_bo_sung' ? 'Yêu cầu bổ sung từ PT' : 'Đánh giá từ PT'
                }
              />
            ) : null}

            <View className="gap-1">
              <Text accessibilityRole="header" className="text-xl font-bold">
                {checkIn.ngay === homNayVietNam() ? 'Bài tập hôm nay' : 'Bài tập'}
              </Text>
              <Text variant="muted" className="text-sm">
                Đã hoàn thành {checkIn.bai_tap_xong_ids.length}/{keHoach.baiTap.length} bài
              </Text>
            </View>
            <DanhSachBaiTap baiTap={keHoach.baiTap} daXong={checkIn.bai_tap_xong_ids} />

            <KhungThe icon="image" tieuDe="Ảnh buổi tập">
              {checkIn.anh[0] ? (
                <Image
                  source={{ uri: checkIn.anh[0].url }}
                  accessibilityLabel="Ảnh buổi tập đã gửi"
                  resizeMode="cover"
                  className="aspect-[16/9] w-full rounded-xl bg-secondary"
                />
              ) : (
                <Text variant="muted" className="text-sm">
                  Bạn không gửi ảnh nào.
                </Text>
              )}
            </KhungThe>

            <KhungThe icon="edit" tieuDe="Ghi chú của bạn">
              {checkIn.ghi_chu ? (
                <Text className="leading-6">{checkIn.ghi_chu}</Text>
              ) : (
                <Text variant="muted" className="text-sm">
                  Bạn không ghi chú gì.
                </Text>
              )}
            </KhungThe>
          </ScrollView>

          <View
            className="gap-2 border-t border-border bg-background px-4 pt-3"
            style={{ paddingBottom: 12 + insets.bottom }}
          >
            {checkIn.sua_duoc ? (
              <Button
                shape="pill"
                accessibilityLabel="Chỉnh sửa check-in"
                onPress={() =>
                  router.push({
                    pathname: '/check-in-buoi-tap',
                    params: { checkInId: checkIn.id },
                  })
                }
                className="min-h-0 border-0 px-0 py-3.5"
              >
                <Icon name="edit" size={18} color={colors.onPrimary} />
                <Text>Chỉnh sửa check-in</Text>
              </Button>
            ) : trangThaiDuyet === 'da_duyet' && !checkIn.tu_tao ? (
              <Text variant="muted" className="text-center text-xs">
                PT đã duyệt check-in này. Muốn đổi, hãy nhắn PT để mở lại.
              </Text>
            ) : null}
            {/* Lộ trình tự tạo không có PT để nhắn. */}
            {checkIn.tu_tao ? null : (
              <Button
                variant="outline"
                shape="pill"
                accessibilityLabel="Nhắn PT"
                // TODO(ROUTE): mở cuộc trò chuyện với PT khi có màn tin nhắn (luong-man-hinh.md, HV-05).
                onPress={() => undefined}
                className="min-h-0 px-0 py-3.5"
              >
                <Icon name="message" size={18} color={colors.text} />
                <Text>Nhắn PT</Text>
              </Button>
            )}
          </View>
        </>
      ) : (
        <>
          <DauManCheckIn tieuDe="Check-in buổi tập" phuDe="" onQuayLai={() => router.back()} />
          <TrangThaiTai
            dangTai={query.isLoading}
            loi={query.error}
            thuLai={() => void query.refetch()}
            chuKhongCo="Chưa có check-in cho buổi tập này."
          />
        </>
      )}
      {toast}
    </View>
  );
}
