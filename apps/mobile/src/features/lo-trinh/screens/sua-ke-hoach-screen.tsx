import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { moMan } from '@/shared/navigation';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { SelectField } from '@/shared/components/select-field';
import { TextField } from '@/shared/components/ui';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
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
import { useCuonToiLoi } from '../hooks/use-cuon-toi-loi';
import { useBanSua, useSuaLoTrinh, type FormSua } from '../hooks/use-sua-ke-hoach';
import { nhanNgayCoThu } from '../utils/ngay';
import { cauLoi } from '../utils/loi-gui';
import { chuSoSanh } from '../utils/so-sanh';
import { coNoiDungKeHoach, loiKeHoach, type LoiKeHoach } from '../utils/tao-yeu-cau';

const TIEU_DE = 'Chỉnh sửa kế hoạch';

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

/** Phần áp dụng từ ngày mai; các phần khác của form đổi ngay khi lưu (N52). */
const noiDungLich = (f: Pick<FormSua, 'buaAn' | 'lichTap' | 'canNang' | 'anhCoThe'>) =>
  chuSoSanh([f.canNang, f.anhCoThe, f.buaAn, f.lichTap]);

/** Nội dung sửa được của form ở dạng chữ, để biết đã đổi gì so với lúc mở (mở màn con rồi quay lại thì không tính là đổi). */
const noiDungForm = (f: Omit<FormSua, 'chiDoc' | 'idTheoAnh'>) =>
  chuSoSanh([f.ten, f.mucTieu, f.ghiChu, f.anhBia, noiDungLich(f)]);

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
  const { cuonRef, ghiViTri, cuonToi } = useCuonToiLoi<'coBan' | LoiKeHoach['khoi']>();

  const lucMo = useMemo(() => noiDungForm(banDau), [banDau]);
  const hienTai = noiDungForm({
    ten,
    mucTieu,
    ghiChu,
    anhBia: anhBia.anh,
    canNang,
    anhCoThe,
    buaAn,
    lichTap,
  });
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(hienTai !== lucMo);

  const loiTen = daKiem && !ten.trim() ? 'Vui lòng nhập tên lộ trình.' : undefined;
  const loiMucTieu = daKiem && !mucTieu ? 'Vui lòng chọn mục tiêu.' : undefined;

  const coTheoDoi = canNang.bat || anhCoThe.bat;
  // Gần hết lộ trình thì từ ngày mai có thể không còn gì; chỉ chặn khi chính lần sửa này bỏ hết nội dung.
  const [trongTuDau] = useState(() => !coNoiDungKeHoach(buaAn, lichTap, chiDoc.so_tuan, coTheoDoi));
  const loiCuaKeHoach = loiKeHoach(buaAn, lichTap, chiDoc.so_tuan, coTheoDoi, trongTuDau);

  const luu = () => {
    if (sua.isPending) return;
    setDaKiem(true);
    if (!ten.trim() || !mucTieu) {
      cuonToi('coBan');
      return;
    }
    if (loiCuaKeHoach) {
      cuonToi(loiCuaKeHoach.khoi);
      return;
    }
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
          datThongBaoSuaKeHoach(
            id,
            noiDungLich({ canNang, anhCoThe, buaAn, lichTap }) !== noiDungLich(banDau),
          );
          thoatSauKhiLuu();
        },
      },
    );
  };

  const loiGui =
    (daKiem ? loiCuaKeHoach?.chu : undefined) ??
    (sua.error ? cauLoi(sua.error, 'Không lưu được thay đổi. Vui lòng thử lại.') : null);

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauMan tieuDe={TIEU_DE} onQuayLai={thoat} />
      <ScrollView
        ref={cuonRef}
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4 pb-6"
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-sm text-muted-foreground">
          {`Thay đổi về lịch áp dụng từ ${nhanNgayCoThu(chiDoc.ap_dung_tu)}; hôm nay và những ngày đã qua giữ nguyên. Tên, mục tiêu, ghi chú và ảnh bìa đổi ngay.`}
        </Text>

        <KhoiForm
          onLayout={ghiViTri('coBan')}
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
              hienTuDau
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
          onLayout={ghiViTri('dinhDuong')}
          buaAn={buaAn}
          onDoi={datBuaAn}
          onMoChiTiet={(buaId) => moMan(router, { pathname: '/dat-bua-an', params: { buaId } })}
          onThem={() => {
            const buaId = themBua();
            if (buaId) moMan(router, { pathname: '/dat-bua-an', params: { buaId } });
          }}
        />

        <KeHoachTapLuyen
          onLayout={ghiViTri('tapLuyen')}
          lich={lichTap}
          soTuan={chiDoc.so_tuan}
          tuTuan={chiDoc.tu_tuan}
          docLap
          tuanDangSua={tuanDangSua}
          onDoiTuan={setTuanDangSua}
          onDoiLich={datLichTap}
          onMoChiTiet={(thu) =>
            moMan(router, {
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
    </KeyboardAvoider>
  );
}
