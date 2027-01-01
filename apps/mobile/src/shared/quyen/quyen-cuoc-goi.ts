import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, type Permission } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import * as SecureStore from 'expo-secure-store';
import {
  laHangTatSanBieuNgu,
  moCaiDatThongBaoHeThongAsync,
} from '../notifications/cai-dat-he-thong';
import { layNotificationAdapter } from '../notifications/notification-adapter';

const KHOA_DA_HIEN = 'gymbase.da_hien_quyen_cuoc_goi';

interface ModuleQuyenCuocGoi {
  layTrangThai(): {
    hienTrenUngDungKhac: boolean;
    /** `null`: bản Android này không có công tắc. */
    thongBaoToanManHinh: boolean | null;
  };
  /** `false` khi máy không có trang cài đặt đó. */
  moHienTrenUngDungKhac(): boolean;
  moThongBaoToanManHinh(): boolean;
}

const layModule = () => requireOptionalNativeModule<ModuleQuyenCuocGoi>('QuyenCuocGoi');

export interface MucQuyen {
  ma: string;
  icon: string;
  nhan: string;
  moTa: string;
  /** `khong_ro`: công tắc riêng của hãng, app không đọc được. */
  trangThai: 'da_bat' | 'chua_bat' | 'khong_ro';
  mo(): Promise<void>;
}

/** Hỏi quyền; người dùng đã từ chối hẳn thì hệ điều hành không hỏi nữa, mở cài đặt của app. */
async function hoiQuyen(quyen: Permission): Promise<void> {
  const ketQua = await PermissionsAndroid.request(quyen);
  if (ketQua === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) await Linking.openSettings();
}

async function hoiThongBao(): Promise<void> {
  const adapter = layNotificationAdapter();
  const hienTai = await adapter?.getPermissionsAsync();
  if (hienTai && !hienTai.granted && hienTai.canAskAgain !== false) {
    await adapter?.requestPermissionsAsync();
    return;
  }
  await moCaiDatThongBaoHeThongAsync();
}

const moHoacVaoCaiDat = async (mo: (() => boolean) | undefined): Promise<void> => {
  if (!mo?.()) await Linking.openSettings();
};

const doi = (bat: boolean): MucQuyen['trangThai'] => (bat ? 'da_bat' : 'chua_bat');

/** Công tắc riêng của các hãng tắt sẵn cho app mới cài: app không đọc và không bật được, chỉ mở đúng trang. */
const MUC_CUA_HANG: readonly MucQuyen[] = [
  {
    ma: 'tu_khoi_chay',
    icon: 'power',
    nhan: 'Cho phép tự động khởi chạy',
    moTa: 'Chạm "Mức sử dụng pin" rồi bật mục này. Tắt thì máy chặn cuộc gọi khi bạn đã đóng app.',
    trangThai: 'khong_ro',
    mo: () => Linking.openSettings(),
  },
  {
    ma: 'bieu_ngu',
    icon: 'bell',
    nhan: 'Màn hình khóa và Biểu ngữ',
    moTa: 'Bật cả hai để cuộc gọi nổi lên, không chỉ là biểu tượng nhỏ.',
    trangThai: 'khong_ro',
    mo: moCaiDatThongBaoHeThongAsync,
  },
  {
    ma: 'tren_man_hinh_khoa',
    icon: 'lock',
    nhan: 'Hiển thị trên màn hình khóa',
    moTa: 'Chạm "Quyền" rồi cho phép mục này; máy realme, OPPO ghi là "Bìa Màn hình khóa".',
    trangThai: 'khong_ro',
    mo: () => Linking.openSettings(),
  },
];

/** Các quyền để nhận cuộc gọi như ứng dụng gọi điện; rỗng trên iOS (CallKit lo hết) và bản app chưa có module native. */
export async function layQuyenCuocGoiAsync(): Promise<MucQuyen[]> {
  const module = Platform.OS === 'android' ? layModule() : null;
  if (!module) return [];
  const { RECORD_AUDIO, CAMERA } = PermissionsAndroid.PERMISSIONS;
  const [thongBao, micro, mayAnh] = await Promise.all([
    layNotificationAdapter()?.getPermissionsAsync(),
    PermissionsAndroid.check(RECORD_AUDIO),
    PermissionsAndroid.check(CAMERA),
  ]);
  const may = module.layTrangThai();
  return [
    {
      ma: 'thong_bao',
      icon: 'bell',
      nhan: 'Thông báo',
      moTa: 'Báo cuộc gọi đến khi bạn không mở GymBase.',
      trangThai: doi(Boolean(thongBao?.granted)),
      mo: hoiThongBao,
    },
    {
      ma: 'micro',
      icon: 'mic',
      nhan: 'Micro',
      moTa: 'Để người kia nghe được bạn.',
      trangThai: doi(micro),
      mo: () => hoiQuyen(RECORD_AUDIO),
    },
    {
      ma: 'may_anh',
      icon: 'video',
      nhan: 'Máy ảnh',
      moTa: 'Dùng khi gọi video.',
      trangThai: doi(mayAnh),
      mo: () => hoiQuyen(CAMERA),
    },
    {
      ma: 'tren_ung_dung_khac',
      icon: 'layers',
      nhan: 'Hiển thị trên ứng dụng khác',
      moTa: 'Chọn GymBase trong danh sách để màn gọi hiện lên khi bạn đang dùng ứng dụng khác.',
      trangThai: doi(may.hienTrenUngDungKhac),
      mo: () => moHoacVaoCaiDat(() => module.moHienTrenUngDungKhac()),
    },
    ...(may.thongBaoToanManHinh === null
      ? []
      : [
          {
            ma: 'toan_man_hinh',
            icon: 'maximize',
            nhan: 'Thông báo toàn màn hình',
            moTa: 'Mở màn gọi đến khi máy đang khóa.',
            trangThai: doi(may.thongBaoToanManHinh),
            mo: () => moHoacVaoCaiDat(() => module.moThongBaoToanManHinh()),
          },
        ]),
    ...(laHangTatSanBieuNgu() ? MUC_CUA_HANG : []),
  ];
}

/** Danh sách quyền, đọc lại mỗi khi quay về app vì người dùng vừa có thể bật trong cài đặt. `null` khi đang đọc. */
export function useQuyenCuocGoi() {
  const [muc, setMuc] = useState<MucQuyen[] | null>(null);
  const docLai = useCallback(
    () =>
      layQuyenCuocGoiAsync()
        .then(setMuc)
        .catch(() => setMuc((cu) => cu ?? [])),
    [],
  );
  useEffect(() => {
    void docLai();
    const dangKy = AppState.addEventListener('change', (trangThai) => {
      if (trangThai === 'active') void docLai();
    });
    return () => dangKy.remove();
  }, [docLai]);
  return { muc, docLai };
}

/** Lần đầu vào app sau khi cài mà còn quyền chưa bật. Trả `true` đúng một lần mỗi lần cài. */
export async function canHienQuyenCuocGoiAsync(): Promise<boolean> {
  const muc = await layQuyenCuocGoiAsync();
  if (muc.every((m) => m.trangThai === 'da_bat')) return false;
  if (await SecureStore.getItemAsync(KHOA_DA_HIEN)) return false;
  await SecureStore.setItemAsync(KHOA_DA_HIEN, '1');
  return true;
}
