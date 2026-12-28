import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { baoCaoApi } from '../api/bao-cao-api';
import { NoiDungBiBaoCao } from '../components/noi-dung-bi-bao-cao';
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

describe('NoiDungBiBaoCao', () => {
  const ve = (loai: string, doiTuong: Partial<DoiTuongBiBaoCao>) =>
    render(
      <MemoryRouter>
        <NoiDungBiBaoCao
          baoCao={
            {
              loai_doi_tuong: loai,
              ban_chup: null,
              doi_tuong: {
                ton_tai: true,
                dang_hien: true,
                noi_dung: null,
                chu_so_huu: null,
                bai_viet_id: null,
                tep_tin_ids: [],
                ...doiTuong,
              },
            } as unknown as BaoCao
          }
        />
      </MemoryRouter>,
    );

  it('bình luận: có đường dẫn sang các bình luận cùng bài', () => {
    ve('tuong_tac_bai_viet', { bai_viet_id: 'b1', noi_dung: 'Xúc phạm' });
    expect(screen.getByRole('link', { name: 'Xem các bình luận của bài này' })).toHaveAttribute(
      'href',
      '/bai-viet?muc=binh-luan&bai_viet_id=b1',
    );
  });

  it('tài khoản không có giới thiệu thì nói rõ', () => {
    ve('tai_khoan', {});
    expect(screen.getByText('Hồ sơ không có phần giới thiệu.')).toBeInTheDocument();
  });
});
