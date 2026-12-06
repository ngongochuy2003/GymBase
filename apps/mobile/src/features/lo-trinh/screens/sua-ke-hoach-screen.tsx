import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { SelectField } from '@/shared/components/select-field';
import { TextField } from '@/shared/components/ui';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useQuyenHan } from '@/shared/hooks/use-quyen-han';
import { ChonAnhBia } from '../components/chon-anh-bia';
import { DauMan } from '../components/form/dau-man';
import { KeHoachDinhDuong } from '../components/form/ke-hoach-dinh-duong';
import { KeHoachTapLuyen } from '../components/form/ke-hoach-tap-luyen';
import { KhoiGhiChu } from '../components/form/khoi-ghi-chu';
import { HangForm, KhoiForm } from '../components/form/thanh-phan-form';
import { TheoDoiDinhKy } from '../components/form/theo-doi-dinh-ky';
import {
  datBuaAn,
  datLichTap,
  dongKhoSua,
  moKhoSua,
  themBua,
  useBanNhapLoTrinh,
} from '../data/ban-nhap-lo-trinh-store';
import { datThongBaoSuaKeHoach } from '../data/danh-gia-check-in-store';
import { useChonMotAnh } from '../hooks/use-chon-mot-anh';
import { useBanSua, useSuaLoTrinh, type FormSua } from '../hooks/use-sua-ke-hoach';
import { nhanNgayCoThu } from '../utils/ngay';
import { cauLoi } from '../utils/loi-gui';
import { loiLichTap } from '../utils/tao-yeu-cau';

const TIEU_DE = 'Chỉnh sửa kế hoạch';

// TODO(ROUTE): PT-06 chờ thiết kế (luong-man-hinh.md, PT-06); màn này tự dựng theo PT-02.
/**
 * PT-06 Chỉnh sửa kế hoạch: form PT-02 nạp dữ liệu hiện có (adr.md, N73). Ngày bắt đầu, thời gian, loại và học viên chỉ đọc;
 * thay đổi về lịch áp dụng từ ngày mai (N52). Dùng chung kho bữa ăn, lịch tập với PT-02 để mở được PT-02a, PT-02b.
 */
export function SuaKeHoachScreen({ id }: { id?: string }) {
  const insets = useSafeAreaInsets();
  const banSua = useBanSua(id);
  const { suaId } = useBanNhapLoTrinh();
  const form = banSua.data;

  useEffect(() => {
    if (!id || !form) return;
    moKhoSua(id, { buaAn: form.buaAn, lichTap: form.lichTap });
    return dongKhoSua;
  }, [id, form]);

  if (id && form && suaId === id) return <FormSuaKeHoach id={id} banDau={form} />;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauMan tieuDe={TIEU_DE} />
      <View className="items-center gap-3 px-4 py-8">
        {banSua.isError ? (
          <>
            <Text accessibilityRole="alert" className="text-center text-sm text-destructive">
              {cauLoi(banSua.error, 'Không tải được kế hoạch.')}
            </Text>
            <Button
              variant="outline"
              shape="pill"
              accessibilityLabel="Thử lại"
              onPress={() => void banSua.refetch()}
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

/** Một dòng thông tin không sửa được. */
function DongChiDoc({ nhan, giaTri }: { nhan: string; giaTri: string }) {
  return (
    <HangForm nhan={nhan}>
      <Text className="text-base text-muted-foreground">{giaTri}</Text>
    </HangForm>
  );
}

function FormSuaKeHoach({ id, banDau }: { id: string; banDau: FormSua }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { chiDoc } = banDau;
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);
  // Chưa biết quyền thì giữ chữ nói về học viên.
  const choMinh = useQuyenHan().data?.la_pt_da_xac_minh === false;
  const sua = useSuaLoTrinh(id, banDau.idTheoAnh);
  const { buaAn, lichTap } = useBanNhapLoTrinh();
  const [ten, setTen] = useState(banDau.ten);
  const [mucTieu, setMucTieu] = useState(banDau.mucTieu);
  const [ghiChu, setGhiChu] = useState(banDau.ghiChu);
  const anhBia = useChonMotAnh(banDau.anhBia, 'ảnh bìa lộ trình');
  const [canNang, setCanNang] = useState(banDau.canNang);
  const [anhCoThe, setAnhCoThe] = useState(banDau.anhCoThe);
  const [tuanDangSua, setTuanDangSua] = useState(chiDoc.tu_tuan);
  const [daKiem, setDaKiem] = useState(false);
  const [loiKeHoach, setLoiKeHoach] = useState<string>();

  const loiTen = daKiem && !ten.trim() ? 'Vui lòng nhập tên lộ trình.' : undefined;
  const loiMucTieu = daKiem && !mucTieu ? 'Vui lòng chọn mục tiêu.' : undefined;

  const luu = () => {
    if (sua.isPending) return;
    setDaKiem(true);
    const loiTap = loiLichTap(lichTap, chiDoc.so_tuan);
    setLoiKeHoach(loiTap);
    if (!ten.trim() || !mucTieu || loiTap) return;
    sua.mutate(
      {
        ten_lo_trinh: ten.trim(),
        muc_tieu: mucTieu,
        mo_ta: ghiChu.trim() || undefined,
        anhBia: anhBia.anh,
        buaAn,
        lichTap,
        soTuan: chiDoc.so_tuan,
        phien_ban: chiDoc.phien_ban,
        can_nang_moi_tuan: canNang.bat ? Number(canNang.tanSuat) : undefined,
        anh_moi_may_tuan: anhCoThe.bat ? Number(anhCoThe.tanSuat) : undefined,
      },
      {
        onSuccess: () => {
          datThongBaoSuaKeHoach(id);
          router.back();
        },
      },
    );
  };

  const loiGui =
    loiKeHoach ??
    (sua.error ? cauLoi(sua.error, 'Không lưu được thay đổi. Vui lòng thử lại.') : null);

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ paddingTop: insets.top }}
    >
      <DauMan tieuDe={TIEU_DE} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4 pb-6"
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-sm text-muted-foreground">
          {`Thay đổi về lịch áp dụng từ ${nhanNgayCoThu(chiDoc.ap_dung_tu)}; hôm nay và những ngày đã qua giữ nguyên. Tên, mục tiêu, ghi chú và ảnh bìa đổi ngay.`}
        </Text>

        <KhoiForm
          icon="clipboard"
          tieuDe="Thông tin cơ bản"
          moTa={
            choMinh
              ? 'Ngày bắt đầu, thời gian và loại không đổi được.'
              : 'Ngày bắt đầu, thời gian, loại và học viên không đổi được.'
          }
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
              error={loiTen}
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
              error={loiMucTieu}
              triggerClassName="min-h-0 h-11"
            />
          </HangForm>
          <DongChiDoc
            nhan="Loại"
            giaTri={chiDoc.loai_lo_trinh === 'nhom' ? 'Lộ trình nhóm' : 'Lộ trình đơn'}
          />
          <DongChiDoc nhan="Ngày bắt đầu" giaTri={nhanNgayCoThu(chiDoc.ngay_bat_dau)} />
          <DongChiDoc nhan="Thời gian" giaTri={`${chiDoc.so_tuan} tuần`} />
          <DongChiDoc nhan="Ngày kết thúc" giaTri={nhanNgayCoThu(chiDoc.ngay_ket_thuc)} />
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
          soTuan={chiDoc.so_tuan}
          tuTuan={chiDoc.tu_tuan}
          docLap
          tuanDangSua={tuanDangSua}
          onDoiTuan={setTuanDangSua}
          onDoiLich={datLichTap}
          onMoChiTiet={(thu) =>
            router.push({
              pathname: '/dat-buoi-tap',
              params: { tuan: String(tuanDangSua), thu: String(thu) },
            })
          }
        />

        <TheoDoiDinhKy
          canNang={canNang}
          anhCoThe={anhCoThe}
          onDoiCanNang={setCanNang}
          onDoiAnhCoThe={setAnhCoThe}
        />

        <KhoiGhiChu giaTri={ghiChu} onDoi={setGhiChu} choMinh={choMinh} />
      </ScrollView>

      <View
        className="border-t border-border bg-background px-4 pt-3"
        style={{ paddingBottom: 12 + insets.bottom }}
      >
        {loiGui ? (
          <Text accessibilityRole="alert" className="pb-2 text-center text-sm text-destructive">
            {loiGui}
          </Text>
        ) : null}
        <Button
          shape="pill"
          accessibilityLabel="Lưu thay đổi"
          disabled={sua.isPending}
          onPress={luu}
          className="min-h-0 border-0 px-0 py-3.5"
        >
          <Text>{sua.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</Text>
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}
