import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { baoCaoApi } from '../api/bao-cao-api';
import { XuLyBaoCao } from '../components/xu-ly-bao-cao';
import type { BaoCao, DoiTuongBiBaoCao } from '../types';

vi.mock('@/core/runtime', () => ({ apiClient: {} }));

const setup = (loaiDoiTuong: string, doiTuong: Partial<DoiTuongBiBaoCao> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <XuLyBaoCao
        baoCao={
          {
            id: 'bc1',
            loai_doi_tuong: loaiDoiTuong,
            doi_tuong: {
              ton_tai: true,
              dang_hien: true,
              chu_so_huu: { id: 'u1', ten: 'An', email: null, dang_hoat_dong: true },
              ...doiTuong,
            },
          } as BaoCao
        }
      />
    </QueryClientProvider>,
  );

describe('XuLyBaoCao', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('ẩn bài viết: đóng báo cáo kèm ẩn nội dung', async () => {
    const xuLy = vi.spyOn(baoCaoApi, 'xuLy').mockResolvedValue();
    setup('bai_viet');

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn nội dung' }));
    await userEvent.click(screen.getByRole('button', { name: 'Spam, quảng cáo.' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn nội dung' }));

    expect(xuLy.mock.calls[0]?.[0]).toEqual({
      id: 'bc1',
      trang_thai: 'da_giai_quyet',
      an_khan_cap: true,
      ghi_chu_xu_ly: 'Spam, quảng cáo.',
    });
  });

  it('chỉ bài viết và bình luận mới ẩn được', () => {
    setup('tin_nhan');
    expect(screen.queryByRole('button', { name: 'Ẩn nội dung' })).not.toBeInTheDocument();
  });

  it('người vi phạm đã bị khóa: không mời khóa lần nữa', () => {
    setup('bai_viet', {
      chu_so_huu: { id: 'u1', ten: 'An', email: null, dang_hoat_dong: false },
    });
    expect(screen.queryByRole('button', { name: 'Khóa người vi phạm' })).not.toBeInTheDocument();
  });
});
