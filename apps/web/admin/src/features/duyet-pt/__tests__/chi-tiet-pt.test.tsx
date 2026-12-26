import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { duyetPtApi } from '../api/duyet-pt-api';
import { ChiTietPt } from '../components/chi-tiet-pt';
import type { ChiTietHoSoPt } from '../types';

vi.mock('@/core/runtime', () => ({ apiClient: {} }));

const pt = (thayDoi: Partial<ChiTietHoSoPt> = {}): ChiTietHoSoPt => ({
  tai_khoan_id: 'pt1',
  ten_hien_thi: 'Phạm Bảo',
  ten_nguoi_dung: null,
  anh_dai_dien_url: null,
  khu_vuc: 'Hà Nội',
  so_nam_kinh_nghiem: 4,
  trang_thai_xac_minh: 'dang_xem_xet',
  ngay_gui: '2026-10-01T00:00:00Z',
  ho_ten: 'Phạm Quốc Bảo',
  email: null,
  dang_hoat_dong: true,
  gioi_thieu: null,
  chuyen_mon: ['Tăng cơ'],
  hinh_thuc_huan_luyen: 'ca_hai',
  ly_do_tu_choi: null,
  nguoi_xac_minh: null,
  ngay_xac_minh: null,
  chung_chi: [],
  ...thayDoi,
});

function setup(hoSo: ChiTietHoSoPt) {
  vi.spyOn(duyetPtApi, 'layChiTiet').mockResolvedValue(hoSo);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ChiTietPt taiKhoanId={hoSo.tai_khoan_id} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ChiTietPt', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('thiếu chứng chỉ: cảnh báo ở hồ sơ và ở hộp xác nhận, vẫn duyệt được', async () => {
    const duyet = vi.spyOn(duyetPtApi, 'duyet').mockResolvedValue();
    setup(pt());

    expect(await screen.findByText(/chưa gửi chứng chỉ nào/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Duyệt hồ sơ' }));
    await userEvent.click(screen.getByRole('button', { name: 'Vẫn duyệt' }));

    expect(duyet.mock.calls[0]?.[0]).toBe('pt1');
  });

  it('từ chối bắt buộc có lý do và gửi đúng lý do', async () => {
    const tuChoi = vi.spyOn(duyetPtApi, 'tuChoi').mockResolvedValue();
    setup(pt());

    await userEvent.click(await screen.findByRole('button', { name: 'Từ chối, ghi lý do' }));
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(tuChoi).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/Lý do/), 'Ảnh mờ');
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(tuChoi.mock.calls[0]?.[0]).toEqual({ taiKhoanId: 'pt1', lyDo: 'Ảnh mờ' });
  });

  it('đã xác minh: chỉ còn thu hồi', async () => {
    setup(pt({ trang_thai_xac_minh: 'da_xac_minh' }));

    expect(await screen.findByRole('button', { name: 'Thu hồi xác minh' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt hồ sơ' })).not.toBeInTheDocument();
  });
});
