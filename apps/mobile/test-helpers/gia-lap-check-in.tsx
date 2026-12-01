import { act, render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { CheckInDto, KeHoachDto } from '@/features/lo-trinh/api/lo-trinh-api';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { AppProviders } from '@/providers/app-providers';

/** Kế hoạch giả: một bữa tối (`toi`) và một buổi tập hai bài (`tap`). */
export const KE_HOACH: KeHoachDto = {
  bua_an: [
    {
      id: 'toi',
      ten: 'Bữa tối',
      gio: '19:00',
      mo_ta: 'Khoai lang, cá hồi',
      kcal: 650,
      anh_url: null,
    },
  ],
  lich_tap: [
    {
      tuan: 1,
      buoi: [
        {
          id: 'tap',
          thu: 1,
          ten: 'Upper A',
          gio: '17:30',
          nhom_co: 'Ngực',
          thoi_luong_phut: 60,
          bai_tap: [
            {
              id: 'bt-1',
              ten: 'Bench Press',
              so_set: 4,
              so_lan: '8 rep',
              link: null,
              anh_url: null,
            },
            { id: 'bt-2', ten: 'Row', so_set: 3, so_lan: null, link: null, anh_url: null },
          ],
        },
      ],
    },
  ],
  can_nang_moi_tuan: null,
  anh_moi_may_tuan: null,
};

export function checkInGia(phan: Partial<CheckInDto> = {}): CheckInDto {
  const bua = (phan.loai ?? 'bua_an') === 'bua_an';
  return {
    id: 'ci',
    lo_trinh_id: 'lt',
    ten_lo_trinh: 'Tăng cơ 8 tuần',
    tu_tao: false,
    lich_nhiem_vu_id: bua ? 'toi' : 'tap',
    loai: 'bua_an',
    ngay: homNayVietNam(),
    trang_thai: 'cho_kiem_tra',
    ket_qua: bua ? 'da_an' : 'da_tap',
    ghi_chu: null,
    phien_ban: 1,
    gui_luc: new Date().toISOString(),
    sua_duoc: true,
    duoc_danh_gia: false,
    lo_trinh_da_dong: false,
    hoc_vien: { tai_khoan_id: 'hv', ten_hien_thi: 'Minh Quân', anh_dai_dien_url: null },
    ke_hoach: bua
      ? {
          tieu_de: 'Bữa tối',
          gio: '19:00',
          mo_ta: 'Khoai lang, cá hồi',
          kcal: 650,
          anh_url: null,
          nhom_co: null,
          thoi_luong_phut: null,
          bai_tap: [],
        }
      : {
          tieu_de: 'Upper A',
          gio: '17:30',
          mo_ta: null,
          kcal: null,
          anh_url: null,
          nhom_co: 'Ngực',
          thoi_luong_phut: 60,
          bai_tap: KE_HOACH.lich_tap[0]!.buoi[0]!.bai_tap,
        },
    bai_tap_xong_ids: [],
    anh: [],
    danh_gia: null,
    ...phan,
  };
}

/** HTTP giả cho màn check-in: lộ trình `lt` và, nếu có, check-in `ci`. */
export function gaLapCheckIn(checkIn?: CheckInDto, tuTao = false) {
  jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/lo-trinh/lt')
      return { data: { id: 'lt', ten_lo_trinh: 'Tăng cơ 8 tuần', tu_tao: tuTao } };
    if (url === '/lo-trinh/lt/ke-hoach') return { data: KE_HOACH };
    if (url === '/check-in/ci' && checkIn) return { data: checkIn };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
  const traLoi = async () => ({
    data: { id: 'ci', trang_thai: tuTao ? 'dat' : 'cho_kiem_tra' },
  });
  return {
    post: jest.spyOn(getMobClient(), 'post').mockImplementation(traLoi),
    put: jest.spyOn(getMobClient(), 'put').mockImplementation(traLoi),
  };
}

/** Cho các query và mutation đang chờ chạy xong. */
export async function choTai() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });
  }
}

export async function veMan(man: ReactElement) {
  await render(<AppProviders>{man}</AppProviders>);
  await choTai();
}
