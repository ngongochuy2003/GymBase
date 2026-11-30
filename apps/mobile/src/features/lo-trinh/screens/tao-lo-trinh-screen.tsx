import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/core/auth/session';
import { ApiError } from '@/core/api/api-error';
import { SelectField, type SelectOption } from '@/shared/components/select-field';
import { TextField } from '@/shared/components/ui';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useQuyenHan } from '@/shared/hooks/use-quyen-han';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { ChonHocVien } from '../components/form/chon-hoc-vien';
import { ChonNgay } from '../components/form/chon-ngay';
import { KeHoachDinhDuong } from '../components/form/ke-hoach-dinh-duong';
import { KeHoachTapLuyen } from '../components/form/ke-hoach-tap-luyen';
import { HangForm, KhoiForm } from '../components/form/thanh-phan-form';
import { TheoDoiDinhKy, type MucTheoDoi } from '../components/form/theo-doi-dinh-ky';
import {
  datBuaAn,
  datLaiBanNhap,
  datLichTap,
  themBua,
  useBanNhapLoTrinh,
} from '../data/ban-nhap-lo-trinh-store';
import { useTaoLoTrinh } from '../hooks/use-tao-lo-trinh';
import type { NguoiLoTrinh } from '../types';
import { congNgay, homNayVietNam, nhanNgayCoThu } from '../utils/ngay';
import { loiLichTap } from '../utils/tao-yeu-cau';

const SO_KY_TU_GHI_CHU = 300;

/** `id` là số tuần. */
const THOI_GIAN: readonly SelectOption[] = [
  { ma: '4', ten: '1 tháng (4 tuần)' },
  { ma: '8', ten: '2 tháng (8 tuần)' },
  { ma: '12', ten: '3 tháng (12 tuần)' },
  { ma: '16', ten: '4 tháng (16 tuần)' },
  { ma: '24', ten: '6 tháng (24 tuần)' },
];

interface Loi {
  ten?: string;
  mucTieu?: string;
  thoiGian?: string;
  hocVien?: string;
}

/** PT-02 Tạo lộ trình. */
export function TaoLoTrinhScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useSession();
  const quyenHan = useQuyenHan();
  const laPtDaXacMinh = quyenHan.data?.la_pt_da_xac_minh;
  const toi: NguoiLoTrinh = { id: user?.id ?? '', ten: 'Tôi' };

  const [ten, setTen] = useState('');
  const [mucTieu, setMucTieu] = useState<string | null>(null);
  const [thoiGian, setThoiGian] = useState<string | null>(null);
  const homNay = homNayVietNam();
  const [ngayDaChon, setNgayDaChon] = useState(homNay);
  // Để form qua nửa đêm thì ngày đã chọn không còn hợp lệ, lấy hôm nay.
  const ngayBatDau = ngayDaChon < homNay ? homNay : ngayDaChon;
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);
  const tao = useTaoLoTrinh();
  const [hocVienDaChon, setHocVienDaChon] = useState<NguoiLoTrinh[]>([]);
  // Người chưa phải PT đã xác minh chỉ tạo được lộ trình cho chính mình.
  const hocVien = laPtDaXacMinh === false ? [toi] : hocVienDaChon;
  // Bữa ăn và lịch tập nằm trong bản nháp dùng chung để hai màn con PT-02a, PT-02b cùng sửa được.
  const { buaAn, lichTap } = useBanNhapLoTrinh();
  const [tuanDangSua, setTuanDangSua] = useState(1);
  const [canNang, setCanNang] = useState<MucTheoDoi>({ bat: true, tanSuat: '2' });
  const [anhCoThe, setAnhCoThe] = useState<MucTheoDoi>({ bat: true, tanSuat: '2' });
  const [ghiChu, setGhiChu] = useState('');
  const [loi, setLoi] = useState<Loi>({});
  const [loiKeHoach, setLoiKeHoach] = useState<string>();

  const soTuan = Number(thoiGian ?? 12);
  const tuanHienThi = Math.min(tuanDangSua, soTuan);

  const kiemTra = (): Loi => ({
    ten: ten.trim() ? undefined : 'Nhập tên lộ trình',
    mucTieu: mucTieu ? undefined : 'Chọn mục tiêu',
    thoiGian: thoiGian ? undefined : 'Chọn thời gian',
    hocVien: hocVien.length > 0 ? undefined : 'Chọn ít nhất một học viên',
  });

  const taoLoTrinh = () => {
    const ketQua = kiemTra();
    setLoi(ketQua);
    const loiTap = loiLichTap(lichTap, Number(thoiGian));
    setLoiKeHoach(loiTap);
    if (Object.values(ketQua).some(Boolean) || loiTap || tao.isPending) return;
    tao.mutate(
      {
        ten_lo_trinh: ten.trim(),
        muc_tieu: mucTieu!,
        ngay_bat_dau: ngayBatDau,
        so_tuan: Number(thoiGian),
        mo_ta: ghiChu.trim() || undefined,
        hoc_vien_ids: hocVien.map((h) => h.id),
        buaAn,
        lichTap,
        can_nang_moi_tuan: canNang.bat ? Number(canNang.tanSuat) : undefined,
        anh_moi_may_tuan: anhCoThe.bat ? Number(anhCoThe.tanSuat) : undefined,
      },
      {
        onSuccess: ({ id }) => {
          datLaiBanNhap();
          router.replace({ pathname: '/chi-tiet-hoc-vien', params: { id } });
        },
      },
    );
  };
  // Lỗi nhập liệu của API kèm lỗi từng trường; hiện câu cụ thể đầu tiên thay cho câu chung.
  const loiTao = loiKeHoach
    ? loiKeHoach
    : tao.error
      ? tao.error instanceof ApiError
        ? (Object.values(tao.error.fieldErrors ?? {})[0]?.[0] ?? tao.error.message)
        : 'Không tạo được lộ trình. Vui lòng thử lại.'
      : null;

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ paddingTop: insets.top }}
    >
      <View className="flex-row items-center gap-3 px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          hitSlop={8}
          onPress={() => router.back()}
        >
          <Icon name="back" size={28} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" className="flex-1 text-2xl font-bold text-foreground">
          Tạo lộ trình
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lưu nháp"
          // TODO(ROUTE): lưu nháp lên server và ở lại màn này; thêm "Bắt đầu lại" (issue #48).
          onPress={() => undefined}
          className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2"
        >
          <Icon name="bookmark" size={18} color={colors.text} />
          <Text className="text-sm font-medium text-foreground">Lưu nháp</Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4 pb-6"
        keyboardShouldPersistTaps="handled"
      >
        <KhoiForm
          icon="clipboard"
          tieuDe="Thông tin cơ bản"
          moTa="Thiết lập mục tiêu và đối tượng cho lộ trình."
        >
          <HangForm nhan="Tên lộ trình" batBuoc>
            <TextField
              hideLabel
              label="Tên lộ trình"
              value={ten}
              onChangeText={setTen}
              maxLength={100}
              placeholder="Ví dụ: Tăng 10 kg trong 3 tháng"
              error={loi.ten}
              containerClassName="h-11 px-3"
            />
          </HangForm>
          <HangForm nhan="Mục tiêu" batBuoc>
            <SelectField
              hideLabel
              singleLine
              label="Mục tiêu"
              icon="target"
              value={mucTieu}
              options={danhMuc.items('muc_tieu_tap_luyen')}
              loading={danhMuc.isPending}
              loadError={danhMuc.isError ? 'Không tải được danh sách mục tiêu.' : undefined}
              onRetry={danhMuc.retry}
              onChange={setMucTieu}
              placeholder="Chọn mục tiêu"
              error={loi.mucTieu}
              triggerClassName="min-h-0 h-11"
            />
          </HangForm>
          <HangForm nhan="Ngày bắt đầu" batBuoc>
            <ChonNgay
              label="Ngày bắt đầu"
              value={ngayBatDau}
              toiThieu={homNay}
              onChange={setNgayDaChon}
            />
          </HangForm>
          <HangForm nhan="Thời gian" batBuoc>
            <SelectField
              hideLabel
              singleLine
              label="Thời gian"
              icon="calendar"
              value={thoiGian}
              options={THOI_GIAN}
              onChange={setThoiGian}
              placeholder="Chọn thời gian"
              error={loi.thoiGian}
              triggerClassName="min-h-0 h-11"
            />
            {thoiGian ? (
              <Text className="text-xs text-muted-foreground">
                {`Kết thúc: ${nhanNgayCoThu(congNgay(ngayBatDau, Number(thoiGian) * 7 - 1))}`}
              </Text>
            ) : null}
          </HangForm>
          <HangForm nhan="Học viên tham gia" batBuoc loi={loi.hocVien} canTren>
            <ChonHocVien
              toi={toi}
              choChonBanBe={laPtDaXacMinh}
              loiQuyen={quyenHan.isError}
              onThuLaiQuyen={() => void quyenHan.refetch()}
              daChon={hocVien}
              onDoi={setHocVienDaChon}
              coLoi={Boolean(loi.hocVien)}
            />
          </HangForm>
        </KhoiForm>

        <KeHoachDinhDuong
          buaAn={buaAn}
          onDoi={datBuaAn}
          onMoChiTiet={(buaId) => router.push({ pathname: '/dat-bua-an', params: { buaId } })}
          onThem={() => {
            const buaId = themBua();
            if (buaId) router.push({ pathname: '/dat-bua-an', params: { buaId } });
          }}
        />

        <KeHoachTapLuyen
          lich={lichTap}
          soTuan={soTuan}
          tuanDangSua={tuanHienThi}
          onDoiTuan={setTuanDangSua}
          onDoiLich={datLichTap}
          onMoChiTiet={(thu) =>
            router.push({
              pathname: '/dat-buoi-tap',
              params: { tuan: String(tuanHienThi), thu: String(thu) },
            })
          }
        />

        <TheoDoiDinhKy
          canNang={canNang}
          anhCoThe={anhCoThe}
          onDoiCanNang={setCanNang}
          onDoiAnhCoThe={setAnhCoThe}
        />

        <KhoiForm
          icon="note"
          tieuDe="Ghi chú cho học viên"
          moTa="Hướng dẫn, lưu ý hoặc yêu cầu đặc biệt cho học viên."
        >
          <View className="rounded-xl border border-border bg-background px-3 pb-2 pt-2">
            <TextInput
              accessibilityLabel="Ghi chú cho học viên"
              value={ghiChu}
              onChangeText={setGhiChu}
              maxLength={SO_KY_TU_GHI_CHU}
              multiline
              textAlignVertical="top"
              placeholder="Nhập ghi chú cho học viên"
              placeholderTextColor={colors.muted}
              className="min-h-[96px] text-base text-foreground"
            />
            <Text className="self-end text-xs text-muted-foreground">
              {ghiChu.length}/{SO_KY_TU_GHI_CHU}
            </Text>
          </View>
        </KhoiForm>
      </ScrollView>

      <View
        className="border-t border-border bg-background px-4 pt-3"
        style={{ paddingBottom: 12 + insets.bottom }}
      >
        {loiTao ? (
          <Text accessibilityRole="alert" className="pb-2 text-center text-sm text-destructive">
            {loiTao}
          </Text>
        ) : null}
        <Button
          shape="pill"
          accessibilityLabel="Tạo lộ trình"
          disabled={tao.isPending}
          onPress={taoLoTrinh}
          className="min-h-0 border-0 px-0 py-3.5"
        >
          <Text>Tạo lộ trình</Text>
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}
