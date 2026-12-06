import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/core/auth/session';
import { SelectField, type SelectOption } from '@/shared/components/select-field';
import { TextField } from '@/shared/components/ui';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useQuyenHan } from '@/shared/hooks/use-quyen-han';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { ChonAnhBia } from '../components/chon-anh-bia';
import { ChonHocVien } from '../components/form/chon-hoc-vien';
import { ChonNgay } from '../components/form/chon-ngay';
import { DangTaoLoTrinh } from '../components/form/dang-tao';
import { DauMan } from '../components/form/dau-man';
import { KeHoachDinhDuong } from '../components/form/ke-hoach-dinh-duong';
import { KeHoachTapLuyen } from '../components/form/ke-hoach-tap-luyen';
import { KhoiGhiChu } from '../components/form/khoi-ghi-chu';
import { HopThoaiNhap } from '../components/form/hop-thoai-nhap';
import { NhapTuLoTrinh } from '../components/form/nhap-tu-lo-trinh';
import { HangForm, KhoiForm } from '../components/form/thanh-phan-form';
import { TheoDoiDinhKy, type MucTheoDoi } from '../components/form/theo-doi-dinh-ky';
import {
  datBuaAn,
  datKeHoach,
  datLaiBanNhap,
  datLichTap,
  themBua,
  useBanNhapLoTrinh,
} from '../data/ban-nhap-lo-trinh-store';
import { useChonMotAnh } from '../hooks/use-chon-mot-anh';
import { useHoiBoThayDoi } from '../hooks/use-hoi-bo-thay-doi';
import { useLuuNhap, useNhapLoTrinh, useXoaNhap } from '../hooks/use-nhap-lo-trinh';
import type { NoiDungNhap } from '../hooks/use-nhap-tu-lo-trinh';
import { useTaoLoTrinh } from '../hooks/use-tao-lo-trinh';
import type { NguoiLoTrinh } from '../types';
import {
  chuanHoaCanNangDangNhap,
  docCanNang,
  loiCanNang,
  mucTieuCoCanNang,
} from '../utils/can-nang-muc-tieu';
import { cauLoi } from '../utils/loi-gui';
import { congNgay, homNayVietNam, nhanNgayCoThu } from '../utils/ngay';
import { moiAnh, type FormNhap } from '../utils/nhap';
import { loiLichTap } from '../utils/tao-yeu-cau';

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
  canNang?: string;
  thoiGian?: string;
  hocVien?: string;
}

/**
 * PT-02 Tạo lộ trình. Chờ đọc xong nháp mới dựng form: dựng form trống trước thì người dùng có thể lưu đè mất nháp. Có
 * nháp thì hỏi dùng tiếp hay xóa trước khi vào form.
 */
export function TaoLoTrinhScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const nhap = useNhapLoTrinh();
  const xoaNhap = useXoaNhap();
  const [dungNhap, setDungNhap] = useState(false);

  if (nhap.data && !dungNhap) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <DauMan tieuDe="Tạo lộ trình" />
        <HopThoaiNhap
          tenNhap={nhap.data.ten.trim()}
          dangXoa={xoaNhap.isPending}
          loi={
            xoaNhap.error
              ? cauLoi(xoaNhap.error, 'Không xóa được nháp. Vui lòng thử lại.')
              : undefined
          }
          onDung={() => setDungNhap(true)}
          onXoa={() => xoaNhap.mutate()}
          onThoat={() => router.back()}
        />
      </View>
    );
  }

  if (nhap.data === undefined) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <DauMan tieuDe="Tạo lộ trình" />
        <View className="items-center gap-3 px-4 py-8">
          {nhap.isError ? (
            <>
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                Không tải được bản nháp.
              </Text>
              <Button
                variant="outline"
                shape="pill"
                accessibilityLabel="Thử lại"
                onPress={() => void nhap.refetch()}
              >
                <Text>Thử lại</Text>
              </Button>
            </>
          ) : (
            <Text className="text-sm text-muted-foreground">Đang tải…</Text>
          )}
        </View>
      </View>
    );
  }

  return <FormTaoLoTrinh banDau={nhap.data} />;
}

const THOI_GIAN_BAO_DA_LUU = 5000;

const gio = (luc: Date) => luc.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

function FormTaoLoTrinh({ banDau }: { banDau: FormNhap | null }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useSession();
  const quyenHan = useQuyenHan();
  const laPtDaXacMinh = quyenHan.data?.la_pt_da_xac_minh;
  const toi: NguoiLoTrinh = { id: user?.id ?? '', ten: 'Tôi' };

  const [ten, setTen] = useState(banDau?.ten ?? '');
  const [mucTieu, setMucTieu] = useState<string | null>(banDau?.mucTieu ?? null);
  const [thoiGian, setThoiGian] = useState<string | null>(banDau?.thoiGian ?? null);
  const [canNangHienTai, setCanNangHienTai] = useState(banDau?.canNangHienTai ?? '');
  const [canNangMucTieu, setCanNangMucTieu] = useState(banDau?.canNangMucTieu ?? '');
  const homNay = homNayVietNam();
  const [ngayDaChon, setNgayDaChon] = useState(banDau?.ngayBatDau ?? homNay);
  // Để form qua nửa đêm thì ngày đã chọn không còn hợp lệ, lấy hôm nay.
  const ngayBatDau = ngayDaChon < homNay ? homNay : ngayDaChon;
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);
  // Mục tiêu tăng hoặc giảm thì hỏi thêm cân nặng hiện tại và mục tiêu.
  const coCanNang = mucTieuCoCanNang(
    danhMuc.items('muc_tieu_tap_luyen').find((m) => m.ma === mucTieu)?.ten,
  );
  const tao = useTaoLoTrinh();
  const luuNhap = useLuuNhap();
  const dangBan = tao.isPending || luuNhap.isPending;
  const anhBia = useChonMotAnh(banDau?.anhBia, 'ảnh bìa lộ trình');
  const [moNhapTu, setMoNhapTu] = useState(false);
  // Dòng "Đã lưu nháp lúc …" tự ẩn.
  const { data: luuLuc, reset: anBaoDaLuu } = luuNhap;
  useEffect(() => {
    if (!luuLuc) return;
    const hen = setTimeout(anBaoDaLuu, THOI_GIAN_BAO_DA_LUU);
    return () => clearTimeout(hen);
  }, [luuLuc, anBaoDaLuu]);
  const [hocVienDaChon, setHocVienDaChon] = useState<NguoiLoTrinh[]>(banDau?.hocVien ?? []);
  // Người chưa phải PT đã xác minh chỉ tạo được lộ trình cho chính mình.
  const hocVien = laPtDaXacMinh === false ? [toi] : hocVienDaChon;
  // Bữa ăn và lịch tập nằm trong bản nháp dùng chung để hai màn con PT-02a, PT-02b cùng sửa được.
  const { buaAn, lichTap } = useBanNhapLoTrinh();
  const [tuanDangSua, setTuanDangSua] = useState(1);
  const [canNang, setCanNang] = useState<MucTheoDoi>(
    banDau?.canNang ?? { bat: true, tanSuat: '2' },
  );
  const [anhCoThe, setAnhCoThe] = useState<MucTheoDoi>(
    banDau?.anhCoThe ?? { bat: true, tanSuat: '2' },
  );
  const [ghiChu, setGhiChu] = useState(banDau?.ghiChu ?? '');
  // Thoát khi đã đổi so với lúc mở form hoặc lần lưu nháp gần nhất thì phải hỏi (nháp đã lưu vẫn còn).
  const hienTai = JSON.stringify([
    ten,
    mucTieu,
    thoiGian,
    ngayDaChon,
    hocVienDaChon.map((h) => h.id),
    buaAn,
    lichTap,
    canNang,
    anhCoThe,
    ghiChu,
    anhBia.anh,
    canNangHienTai,
    canNangMucTieu,
  ]);
  const [mocDaLuu, setMocDaLuu] = useState(hienTai);
  const { thoat } = useHoiBoThayDoi(hienTai !== mocDaLuu);
  const [loi, setLoi] = useState<Loi>({});
  const [loiKeHoach, setLoiKeHoach] = useState<string>();

  const soTuan = Number(thoiGian ?? 12);
  const tuanHienThi = Math.min(tuanDangSua, soTuan);

  const kiemTra = (): Loi => ({
    ten: ten.trim() ? undefined : 'Vui lòng nhập tên lộ trình.',
    mucTieu: mucTieu ? undefined : 'Vui lòng chọn mục tiêu.',
    thoiGian: thoiGian ? undefined : 'Vui lòng chọn thời gian của lộ trình.',
    hocVien: hocVien.length > 0 ? undefined : 'Vui lòng chọn ít nhất 1 học viên.',
    canNang: coCanNang ? loiCanNang(canNangHienTai, canNangMucTieu) : undefined,
  });

  const taoLoTrinh = () => {
    const ketQua = kiemTra();
    setLoi(ketQua);
    const loiTap = loiLichTap(lichTap, Number(thoiGian));
    setLoiKeHoach(loiTap);
    if (Object.values(ketQua).some(Boolean) || loiTap || dangBan) return;
    luuNhap.reset();
    const giaTriBatDau = coCanNang ? docCanNang(canNangHienTai) : undefined;
    const giaTriMucTieu = coCanNang ? docCanNang(canNangMucTieu) : undefined;
    // TODO(CHISO): tạm cố định chỉ số mục tiêu là cân nặng; thêm lựa chọn tỷ lệ mỡ khi có thiết kế.
    const mucTieuCanNang =
      giaTriBatDau !== undefined && giaTriMucTieu !== undefined
        ? {
            chi_so_muc_tieu: 'can_nang' as const,
            gia_tri_bat_dau: giaTriBatDau,
            gia_tri_muc_tieu: giaTriMucTieu,
          }
        : {};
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
        anhBia: anhBia.anh,
        can_nang_moi_tuan: canNang.bat ? Number(canNang.tanSuat) : undefined,
        anh_moi_may_tuan: anhCoThe.bat ? Number(anhCoThe.tanSuat) : undefined,
        ...mucTieuCanNang,
      },
      {
        onSuccess: ({ id }) => {
          datLaiBanNhap();
          router.replace({ pathname: '/chi-tiet-hoc-vien', params: { id } });
        },
      },
    );
  };
  const luu = () => {
    if (dangBan) return;
    tao.reset();
    setLoiKeHoach(undefined);
    luuNhap.mutate(
      {
        ten,
        mucTieu,
        thoiGian,
        ngayBatDau,
        // Không giữ ảnh đại diện: URL có hạn nên nạp lại sẽ hỏng.
        hocVien: hocVien.map(({ id, ten: tenNguoi, tenNguoiDung }) => ({
          id,
          ten: tenNguoi,
          tenNguoiDung,
        })),
        buaAn,
        lichTap,
        canNang,
        anhCoThe,
        ghiChu,
        anhBia: anhBia.anh,
        canNangHienTai,
        canNangMucTieu,
      },
      { onSuccess: () => setMocDaLuu(hienTai) },
    );
  };

  const dienNoiDung = (noiDung: NoiDungNhap) => {
    setTen(noiDung.ten);
    setMucTieu(noiDung.mucTieu);
    setThoiGian(noiDung.thoiGian);
    anhBia.dat(noiDung.anhBia);
    datKeHoach({ buaAn: noiDung.buaAn, lichTap: noiDung.lichTap });
    setTuanDangSua(1);
    setCanNang(noiDung.canNang);
    setAnhCoThe(noiDung.anhCoThe);
    setGhiChu(noiDung.ghiChu);
    setCanNangHienTai(noiDung.canNangHienTai ?? '');
    setCanNangMucTieu(noiDung.canNangMucTieu ?? '');
    setLoi({});
    setLoiKeHoach(undefined);
    tao.reset();
    luuNhap.reset();
  };
  const coNoiDung = () =>
    Boolean(
      ten.trim() ||
      mucTieu ||
      thoiGian ||
      ghiChu.trim() ||
      anhBia.anh ||
      moiAnh({ buaAn, lichTap }).length ||
      buaAn.some((b) => b.moTa || b.kcal !== undefined) ||
      lichTap.chung.length ||
      Object.keys(lichTap.rieng).length,
    );
  const nhapNoiDung = (noiDung: NoiDungNhap) => {
    setMoNhapTu(false);
    if (!coNoiDung()) {
      dienNoiDung(noiDung);
      return;
    }
    Alert.alert(
      'Thay nội dung đang điền?',
      'Nội dung đang điền sẽ bị thay bằng nội dung của lộ trình đã chọn.',
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Thay', style: 'destructive', onPress: () => dienNoiDung(noiDung) },
      ],
    );
  };
  // Lộ trình nhập vào có thể dài khác các mức có sẵn.
  const cacThoiGian =
    thoiGian && !THOI_GIAN.some((o) => o.ma === thoiGian)
      ? [...THOI_GIAN, { ma: thoiGian, ten: `${thoiGian} tuần` }]
      : THOI_GIAN;

  const loiGui =
    loiKeHoach ??
    (tao.error
      ? cauLoi(tao.error, 'Không tạo được lộ trình. Vui lòng thử lại.')
      : luuNhap.error
        ? cauLoi(luuNhap.error, 'Không lưu được nháp. Vui lòng thử lại.')
        : null);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ paddingTop: insets.top }}
    >
      <DauMan
        tieuDe="Tạo lộ trình"
        onQuayLai={thoat}
        phai={
          laPtDaXacMinh ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nhập"
              accessibilityState={{ disabled: dangBan }}
              disabled={dangBan}
              onPress={() => setMoNhapTu(true)}
              className="rounded-full border border-border bg-card px-5 py-2"
            >
              <Text className="text-sm font-medium text-foreground">Nhập</Text>
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4 pb-6"
        keyboardShouldPersistTaps="handled"
      >
        <KhoiForm
          icon="clipboard"
          tieuDe="Thông tin cơ bản"
          moTa="Tên, mục tiêu và thời gian của lộ trình."
        >
          <ChonAnhBia
            anh={anhBia.anh}
            loi={anhBia.loi}
            onThuVien={anhBia.thuVien}
            onXoa={anhBia.xoa}
          />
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
          {coCanNang ? (
            <View className="gap-1.5">
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <TextField
                    hideLabel
                    label="Cân nặng hiện tại (kg)"
                    placeholder="Cân nặng hiện tại"
                    keyboardType="decimal-pad"
                    value={canNangHienTai}
                    onChangeText={(chu) => setCanNangHienTai(chuanHoaCanNangDangNhap(chu))}
                    containerClassName="h-11 px-3"
                  />
                </View>
                <View className="flex-1">
                  <TextField
                    hideLabel
                    label="Cân nặng mục tiêu (kg)"
                    placeholder="Cân nặng mục tiêu"
                    keyboardType="decimal-pad"
                    value={canNangMucTieu}
                    onChangeText={(chu) => setCanNangMucTieu(chuanHoaCanNangDangNhap(chu))}
                    containerClassName="h-11 px-3"
                  />
                </View>
              </View>
              {loi.canNang ? (
                <Text accessibilityRole="alert" className="text-xs text-destructive">
                  {loi.canNang}
                </Text>
              ) : null}
            </View>
          ) : null}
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
              options={cacThoiGian}
              onChange={setThoiGian}
              placeholder="Chọn thời gian"
              error={loi.thoiGian}
              triggerClassName="min-h-0 h-11"
            />
            {thoiGian ? (
              <Text className="text-xs text-muted-foreground">
                {`Lộ trình sẽ kết thúc vào ${nhanNgayCoThu(congNgay(ngayBatDau, Number(thoiGian) * 7 - 1))}`}
              </Text>
            ) : null}
          </HangForm>
          {laPtDaXacMinh === false ? null : (
            <HangForm nhan="Học viên tham gia" batBuoc loi={loi.hocVien}>
              <ChonHocVien
                toi={toi}
                daBietQuyen={laPtDaXacMinh === true}
                loiQuyen={quyenHan.isError}
                onThuLaiQuyen={() => void quyenHan.refetch()}
                daChon={hocVien}
                onDoi={setHocVienDaChon}
                coLoi={Boolean(loi.hocVien)}
              />
            </HangForm>
          )}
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

        <KhoiGhiChu giaTri={ghiChu} onDoi={setGhiChu} choMinh={laPtDaXacMinh === false} />
      </ScrollView>

      <View
        className="border-t border-border bg-background px-4 pt-3"
        style={{ paddingBottom: 12 + insets.bottom }}
      >
        {loiGui ? (
          <Text accessibilityRole="alert" className="pb-2 text-center text-sm text-destructive">
            {loiGui}
          </Text>
        ) : luuNhap.data ? (
          <Text className="pb-2 text-center text-sm text-muted-foreground">
            {`Đã lưu nháp lúc ${gio(luuNhap.data)}`}
          </Text>
        ) : null}
        <View className="flex-row items-stretch gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lưu nháp"
            accessibilityState={{ disabled: dangBan, busy: luuNhap.isPending }}
            disabled={dangBan}
            onPress={luu}
            className="min-h-12 w-16 items-center justify-center rounded-full border border-input bg-card active:opacity-75"
          >
            {luuNhap.isPending ? (
              <ActivityIndicator color={colors.text} />
            ) : (
              <Icon name="bookmark" size={24} color={colors.text} />
            )}
          </Pressable>
          <Button
            shape="pill"
            accessibilityLabel="Tạo lộ trình"
            disabled={dangBan}
            onPress={taoLoTrinh}
            className="min-h-0 flex-1 border-0 px-0 py-3.5"
          >
            <Text>Tạo lộ trình</Text>
          </Button>
        </View>
      </View>
      {moNhapTu ? <NhapTuLoTrinh onDong={() => setMoNhapTu(false)} onNhap={nhapNoiDung} /> : null}
      {tao.isPending ? <DangTaoLoTrinh {...tao.tienDo} /> : null}
    </KeyboardAvoidingView>
  );
}
