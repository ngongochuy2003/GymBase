import { type ElementRef, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/core/api/api-error';
import { cn } from '@/lib/utils';
import { TextField } from '@/shared/components/ui';
import { Icon } from '@/shared/icons';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import { useTheme } from '@/shared/theme/theme';
import {
  thanhKeHoachBuaAn,
  thanhKeHoachBuoiTap,
  thanhNguoi,
  thanhTrangThaiDuyet,
  type DanhGiaDto,
} from '../api/lo-trinh-api';
import { AnhDaiDien } from '../components/anh-nguoi';
import { DauManCheckIn, TheBuaAn } from '../components/check-in-bua-an';
import { DanhSachBaiTap, KET_QUA_BUOI_TAP, TheBuoiTap } from '../components/check-in-buoi-tap';
import { KhoiDanhGiaPt } from '../components/chi-tiet-tien-do';
import { KhungThe } from '../components/khung-the';
import { NhanDuyet } from '../components/quan-ly/thanh-phan';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { datThongBaoDanhGia } from '../data/danh-gia-check-in-store';
import { useCheckIn, useGuiDanhGia } from '../hooks/use-check-in';
import { useNhanTin } from '../hooks/use-nhan-tin';
import type { NguoiLoTrinh } from '../types';
import { gioVietNam } from '../utils/ngay';

/** Độ dài tối đa của nhận xét (cùng giới hạn N6 với các ghi chú khác). */
const TOI_DA_KY_TU_NHAN_XET = 300;
/** Số ô ảnh trên một hàng (khớp số ảnh tối đa của check-in bữa ăn). */
const SO_O_ANH = 3;

/** Ô báo kết quả học viên đã báo: xanh khi hoàn thành, cam khi làm một phần, đỏ khi bỏ bữa hoặc nghỉ tập. */
function KetQuaHocVien({
  kieu,
  tieuDe,
  moTa,
}: {
  kieu: 'thanh_cong' | 'canh_bao' | 'loi';
  tieuDe: string;
  moTa: string;
}) {
  const { colors } = useTheme();
  const k = {
    thanh_cong: {
      nen: 'bg-success/15',
      icon: 'check',
      nenIcon: 'bg-primary',
      chu: 'text-success-strong',
    },
    canh_bao: {
      nen: 'bg-warning/15',
      icon: 'circle-half',
      nenIcon: 'bg-warning',
      chu: 'text-warning-strong',
    },
    loi: {
      nen: 'bg-destructive/15',
      icon: 'close',
      nenIcon: 'bg-destructive',
      chu: 'text-destructive-strong',
    },
  }[kieu];
  return (
    <View className={cn('flex-row items-center gap-3 rounded-2xl p-4', k.nen)}>
      <View className={cn('size-12 items-center justify-center rounded-full', k.nenIcon)}>
        <Icon name={k.icon} size={26} color={colors.onPrimary} />
      </View>
      <View className="flex-1">
        <Text className={cn('text-lg font-bold', k.chu)}>{tieuDe}</Text>
        <Text variant="muted" className="text-sm">
          {moTa}
        </Text>
      </View>
    </View>
  );
}

/** Học viên gửi gì: người gửi, ảnh và ghi chú. Bữa ăn có tối đa 3 ảnh; buổi tập có một ảnh. `tuTao` thì xưng "bạn". */
function KhoiHocVienGui({
  hocVien,
  anh,
  nhanAnh,
  ghiChu,
  gioGui,
  tuTao,
}: {
  hocVien: NguoiLoTrinh;
  anh: readonly string[];
  nhanAnh: string;
  ghiChu: string;
  gioGui: string;
  tuTao: boolean;
}) {
  return (
    <KhungThe icon="image" tieuDe={tuTao ? 'Ảnh và ghi chú' : 'Học viên gửi'}>
      <View className="flex-row items-center gap-3">
        <AnhDaiDien uri={hocVien.anh} ten={hocVien.ten} className="size-10" />
        <View className="flex-1">
          <Text className="font-bold">{hocVien.ten}</Text>
          <Text variant="muted" className="text-sm">
            Gửi lúc {gioGui}
          </Text>
        </View>
      </View>
      {anh.length > 0 ? (
        <View className="flex-row gap-3">
          {anh.map((uri) => (
            <Image
              key={uri}
              source={{ uri }}
              accessibilityLabel={nhanAnh}
              resizeMode="cover"
              className="aspect-square flex-1 rounded-xl bg-secondary"
            />
          ))}
          {Array.from({ length: Math.max(0, SO_O_ANH - anh.length) }, (_, i) => (
            <View key={`trong-${i}`} className="aspect-square flex-1" />
          ))}
        </View>
      ) : (
        <Text variant="muted" className="text-sm">
          {tuTao ? 'Bạn không gửi ảnh nào.' : 'Học viên không gửi ảnh nào.'}
        </Text>
      )}
      <View className="rounded-2xl bg-secondary p-3">
        <Text variant="muted" className="text-xs">
          {tuTao ? 'Ghi chú của bạn' : 'Ghi chú của học viên'}
        </Text>
        <Text className="leading-6">
          {ghiChu || (tuTao ? 'Bạn không ghi chú gì.' : 'Học viên không ghi chú gì.')}
        </Text>
      </View>
    </KhungThe>
  );
}

/**
 * PT-04 Đánh giá check-in bữa ăn hoặc buổi tập của một học viên: kế hoạch lúc check-in (không phải kế hoạch mới sau khi sửa,
 * K5), kết quả học viên báo, ảnh và ghi chú, rồi ô "Nhận xét của PT" với ba nút. "Duyệt" cho nhận xét tùy chọn; "Yêu cầu bổ
 * sung" bắt buộc nhận xét để học viên biết cần bổ sung gì (N13). Gửi xong quay về màn trước; mở từ PT-03 thì PT-03 hiện banner "Đã gửi đánh giá cho
 * học viên". Check-in đã duyệt hoặc đang chờ bổ sung, và lộ trình đã đóng, chỉ xem. Học viên sửa trong lúc PT đang xem thì
 * server không ghi đánh giá; màn tải bản mới để PT xem lại rồi mới gửi.
 */
export function DanhGiaCheckInScreen({
  checkInId,
  tuDuyetNhanh = false,
}: {
  checkInId?: string;
  /** Mở từ PT-05 thì quay về đó, không để banner cho PT-03. */
  tuDuyetNhanh?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const query = useCheckIn(checkInId, true);
  const gui = useGuiDanhGia(checkInId);
  const nhanTin = useNhanTin();
  const checkIn = query.data;
  const cuon = useRef<ElementRef<typeof ScrollView>>(null);
  const [nhanXet, setNhanXet] = useState('');
  const [loi, setLoi] = useState<string>();
  // Phiên bản PT đã mở xem, gửi kèm đánh giá: bản mới về sau đó thì server chặn và PT được báo.
  const [phienBanDaXem, setPhienBanDaXem] = useState<number>();
  if (checkIn && query.isFetchedAfterMount && phienBanDaXem === undefined) {
    setPhienBanDaXem(checkIn.phien_ban);
  }

  const duocDanhGia = Boolean(checkIn?.duoc_danh_gia);
  // Lộ trình tự tạo: người xem chính là người báo, không có PT duyệt.
  const tuTao = Boolean(checkIn?.tu_tao);
  const moTaKetQua = tuTao ? 'Kết quả bạn đã báo' : 'Kết quả học viên báo';
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(duocDanhGia && nhanXet.trim() !== '');

  const dangGui = useRef(false);
  const danhGia = async (trangThai: DanhGiaDto['trang_thai']) => {
    // `isPending` chỉ khóa nút sau lần vẽ lại nên bấm đôi vẫn lọt; gửi xong thì giữ khóa vì màn đang đóng.
    if (phienBanDaXem === undefined || dangGui.current) return;
    const loiNhanXet = nhanXet.trim();
    if (trangThai === 'can_dieu_chinh' && !loiNhanXet) {
      setLoi('Vui lòng nhập nội dung cần học viên bổ sung.');
      return;
    }
    setLoi(undefined);
    dangGui.current = true;
    try {
      await gui.mutateAsync({
        trang_thai: trangThai,
        phien_ban: phienBanDaXem,
        nhan_xet: loiNhanXet,
      });
    } catch (e) {
      setLoi(e instanceof ApiError ? e.message : 'Có lỗi xảy ra. Vui lòng thử lại.');
      if (e instanceof ApiError && e.code === 'CHECK_IN_CHANGED') {
        const moi = await query.refetch();
        setPhienBanDaXem(moi.data?.phien_ban);
      }
      dangGui.current = false;
      return;
    }
    if (!tuDuyetNhanh) datThongBaoDanhGia(checkIn!.lo_trinh_id);
    thoatSauKhiLuu();
  };

  const hocVien = checkIn && thanhNguoi(checkIn.hoc_vien);
  const anh = checkIn?.anh.map((a) => a.url) ?? [];
  const keHoach = checkIn && { ...checkIn.ke_hoach, ten: checkIn.ke_hoach.tieu_de };
  const buaAn = checkIn?.loai === 'bua_an' && keHoach ? thanhKeHoachBuaAn(keHoach) : undefined;
  const buoiTap =
    checkIn?.loai === 'buoi_tap' && keHoach ? thanhKeHoachBuoiTap(keHoach) : undefined;
  const ketQuaBuoi =
    checkIn && checkIn.ket_qua !== 'da_an' && checkIn.ket_qua !== 'bo_bua'
      ? KET_QUA_BUOI_TAP[checkIn.ket_qua]
      : undefined;
  const trangThaiDuyet = checkIn && thanhTrangThaiDuyet(checkIn.trang_thai);
  const dongLoiGui = loi ? (
    <Text accessibilityRole="alert" variant="destructive" className="text-sm">
      {loi}
    </Text>
  ) : null;

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe={duocDanhGia ? 'Đánh giá check-in' : 'Chi tiết check-in'}
        phuDe={hocVien ? `${hocVien.ten} • ${checkIn.ten_lo_trinh}` : ''}
        onQuayLai={thoat}
      />
      {checkIn && hocVien && trangThaiDuyet ? (
        <>
          <ScrollView
            ref={cuon}
            className="flex-1"
            keyboardShouldPersistTaps="handled"
            // Dòng báo lỗi hiện ở cuối, ngay trên thanh nút: cuộn hết để không bị che.
            onContentSizeChange={() => {
              if (loi) cuon.current?.scrollToEnd();
            }}
            contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
            contentContainerStyle={{ paddingBottom: 24 + (tuTao ? insets.bottom : 0) }}
          >
            {buaAn ? (
              <>
                <TheBuaAn keHoach={buaAn} />
                <KetQuaHocVien
                  kieu={checkIn.ket_qua === 'da_an' ? 'thanh_cong' : 'loi'}
                  tieuDe={checkIn.ket_qua === 'da_an' ? 'Đã ăn' : 'Bỏ bữa'}
                  moTa={moTaKetQua}
                />
                <KhoiHocVienGui
                  hocVien={hocVien}
                  anh={anh}
                  tuTao={tuTao}
                  nhanAnh={tuTao ? 'Ảnh bữa ăn đã gửi' : 'Ảnh bữa ăn học viên gửi'}
                  ghiChu={checkIn.ghi_chu ?? ''}
                  gioGui={gioVietNam(checkIn.gui_luc)}
                />
              </>
            ) : null}

            {buoiTap && ketQuaBuoi ? (
              <>
                <TheBuoiTap keHoach={buoiTap} />
                <KetQuaHocVien kieu={ketQuaBuoi.kieu} tieuDe={ketQuaBuoi.nhan} moTa={moTaKetQua} />
                <View className="gap-1">
                  <Text accessibilityRole="header" className="text-xl font-bold">
                    Bài tập
                  </Text>
                  <Text variant="muted" className="text-sm">
                    Đã hoàn thành {checkIn.bai_tap_xong_ids.length}/{buoiTap.baiTap.length} bài
                  </Text>
                </View>
                <DanhSachBaiTap baiTap={buoiTap.baiTap} daXong={checkIn.bai_tap_xong_ids} />
                <KhoiHocVienGui
                  hocVien={hocVien}
                  anh={anh}
                  tuTao={tuTao}
                  nhanAnh={tuTao ? 'Ảnh buổi tập đã gửi' : 'Ảnh buổi tập học viên gửi'}
                  ghiChu={checkIn.ghi_chu ?? ''}
                  gioGui={gioVietNam(checkIn.gui_luc)}
                />
              </>
            ) : null}

            {duocDanhGia ? (
              <KhungThe
                icon="edit"
                tieuDe="Nhận xét của PT"
                tieuDePhu="(bắt buộc khi yêu cầu bổ sung)"
              >
                <View>
                  <TextField
                    hideLabel
                    multiline
                    label="Nhận xét của PT"
                    placeholder="Ví dụ: Khẩu phần ổn, đủ protein. Bữa sau giữ lượng rau như hôm nay nhé."
                    value={nhanXet}
                    onChangeText={(chu) => {
                      setNhanXet(chu);
                      setLoi(undefined);
                    }}
                    maxLength={TOI_DA_KY_TU_NHAN_XET}
                    textAlignVertical="top"
                    containerClassName="min-h-[96px] pb-8"
                  />
                  <Text variant="muted" className="absolute bottom-2 right-3 text-xs">
                    {nhanXet.length}/{TOI_DA_KY_TU_NHAN_XET}
                  </Text>
                </View>
                {dongLoiGui}
              </KhungThe>
            ) : (
              <>
                {dongLoiGui}
                {checkIn.danh_gia?.nhan_xet ? (
                  <KhoiDanhGiaPt
                    danhGia={{
                      pt: { id: '', ten: checkIn.danh_gia.ten_nguoi_danh_gia },
                      noiDung: checkIn.danh_gia.nhan_xet,
                      thoiDiem: gioVietNam(checkIn.danh_gia.ngay_danh_gia),
                    }}
                    tieuDe={
                      trangThaiDuyet === 'can_bo_sung'
                        ? 'Yêu cầu bổ sung đã gửi'
                        : 'Nhận xét của PT'
                    }
                  />
                ) : null}
                {!tuTao || checkIn.lo_trinh_da_dong ? (
                  <View className="flex-row items-center gap-2 rounded-xl bg-secondary p-3">
                    <Icon name="lock" size={16} color={colors.muted} />
                    <Text variant="muted" className="flex-1 text-sm">
                      {checkIn.lo_trinh_da_dong
                        ? 'Lộ trình đã đóng nên chỉ xem được.'
                        : trangThaiDuyet === 'can_bo_sung'
                          ? 'Đang chờ học viên bổ sung. Học viên gửi lại thì bạn đánh giá tiếp.'
                          : trangThaiDuyet === 'da_duyet'
                            ? 'Check-in này đã được duyệt. Học viên không sửa được nữa.'
                            : 'Bạn chỉ xem được check-in này.'}
                    </Text>
                    {tuTao ? null : <NhanDuyet trangThai={trangThaiDuyet} />}
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>

          {tuTao ? null : (
            <View
              className="gap-2 border-t border-border bg-background px-4 pt-3"
              style={{ paddingBottom: 12 + insets.bottom }}
            >
              {duocDanhGia ? (
                <View className="flex-row gap-2">
                  <Button
                    shape="pill"
                    accessibilityLabel="Duyệt"
                    disabled={gui.isPending || phienBanDaXem === undefined}
                    onPress={() => void danhGia('dat')}
                    className="min-h-0 flex-1 border-0 px-0 py-3.5"
                  >
                    <Icon name="check" size={18} color={colors.onPrimary} />
                    <Text>Duyệt</Text>
                  </Button>
                  <Button
                    variant="outline"
                    shape="pill"
                    accessibilityLabel="Yêu cầu bổ sung"
                    disabled={gui.isPending || phienBanDaXem === undefined}
                    onPress={() => void danhGia('can_dieu_chinh')}
                    className="min-h-0 flex-1 px-3 py-3.5"
                  >
                    <Text className="shrink text-center">Yêu cầu bổ sung</Text>
                  </Button>
                </View>
              ) : null}
              <Button
                variant="outline"
                shape="pill"
                accessibilityLabel="Nhắn tin học viên"
                onPress={() => nhanTin.voiNguoi(checkIn.hoc_vien.tai_khoan_id)}
                className="min-h-0 px-0 py-3.5"
              >
                <Icon name="message" size={18} color={colors.text} />
                <Text>Nhắn tin học viên</Text>
              </Button>
            </View>
          )}
        </>
      ) : (
        <TrangThaiTai
          dangTai={query.isLoading}
          loi={query.error}
          thuLai={() => void query.refetch()}
          chuKhongCo="Không tìm thấy check-in."
        />
      )}
    </KeyboardAvoider>
  );
}
