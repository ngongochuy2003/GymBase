import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CommentBottomSheet } from '@/features/feed/components/comment-bottom-sheet';
import { usePostComments } from '@/features/feed/hooks/use-post-comments';
import { guiBaoCaoViPham } from '@/features/kiem-duyet/api/kiem-duyet-api';

jest.mock('@/features/feed/hooks/use-post-comments', () => ({
  usePostComments: jest.fn(),
  useAddCommentMutation: () => ({ mutate: jest.fn(), isPending: false }),
}));
jest.mock('@/features/kiem-duyet/api/kiem-duyet-api', () => ({ guiBaoCaoViPham: jest.fn() }));
jest.mock('@/core/auth/session', () => ({ useOptionalSession: () => ({ user: { id: 'toi' } }) }));

const binhLuan = (id: string, taiKhoanId: string) => ({
  id,
  bai_viet_id: 'b1',
  tai_khoan_id: taiKhoanId,
  ten_nguoi_dung: 'Minh',
  anh_dai_dien_url: null,
  noi_dung: `Nội dung ${id}`,
  tuong_tac_cha_id: null,
  ngay_tao: '2026-12-28T00:00:00Z',
});

test('báo cáo bình luận của người khác rồi ẩn nó với người báo cáo', async () => {
  jest.mocked(usePostComments).mockReturnValue({
    data: [binhLuan('c1', 'nguoi-khac'), binhLuan('c2', 'toi')],
    isLoading: false,
  } as unknown as ReturnType<typeof usePostComments>);
  jest
    .mocked(guiBaoCaoViPham)
    .mockResolvedValue({ id: 'ma-1' } as Awaited<ReturnType<typeof guiBaoCaoViPham>>);

  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } });
  await render(
    <QueryClientProvider client={client}>
      <CommentBottomSheet
        visible
        post={{ id: 'b1', author: { name: 'A' }, timeLabel: '', content: '' } as never}
        onClose={jest.fn()}
      />
    </QueryClientProvider>,
  );

  // Bình luận của mình không có nút tùy chọn.
  expect(screen.queryByTestId('more-btn-c2')).toBeNull();

  await fireEvent.press(screen.getByTestId('more-btn-c1'));
  await fireEvent.press(screen.getByText('Báo cáo bình luận'));
  await fireEvent.press(screen.getByText('Lý do khác'));
  await fireEvent.press(screen.getByLabelText('Gửi báo cáo'));

  await waitFor(() => expect(screen.getByText('Mã báo cáo: ma-1')).toBeTruthy());
  expect(guiBaoCaoViPham).toHaveBeenCalledWith({
    loai_doi_tuong: 'tuong_tac_bai_viet',
    doi_tuong_id: 'c1',
    ly_do: 'khac',
    mo_ta: undefined,
  });
  expect(screen.queryByText('Nội dung c1')).toBeNull();
});
