import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { guiBaoCaoViPham } from '../api/kiem-duyet-api';
import { BaoCaoSheet } from '../components/bao-cao-sheet';
import { layNhomLyDo } from '../config/ly-do-bao-cao';

jest.mock('../api/kiem-duyet-api', () => ({ guiBaoCaoViPham: jest.fn() }));

const gui = jest.mocked(guiBaoCaoViPham);

function ve(loai: 'bai_viet' | 'tai_khoan', onDaGui = jest.fn()) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <BaoCaoSheet doiTuong={{ loai, id: 'x1' }} onClose={jest.fn()} onDaGui={onDaGui} />
    </QueryClientProvider>,
  );
}

beforeEach(() => gui.mockReset());

test('báo cáo bài viết: chọn nhóm, trường hợp rồi gửi, hiện mã báo cáo', async () => {
  gui.mockResolvedValue({ id: 'ma-1' } as Awaited<ReturnType<typeof guiBaoCaoViPham>>);
  const onDaGui = jest.fn();
  await ve('bai_viet', onDaGui);

  await fireEvent.press(screen.getByText('Lừa đảo, giả mạo, spam'));
  expect(screen.queryByText('Giả PT, giả chứng chỉ')).toBeNull();
  await fireEvent.press(screen.getByText('Spam, quảng cáo lừa đảo'));
  await fireEvent.press(screen.getByLabelText('Gửi báo cáo'));

  await waitFor(() => expect(screen.getByText('Mã báo cáo: ma-1')).toBeTruthy());
  expect(gui).toHaveBeenCalledWith({
    loai_doi_tuong: 'bai_viet',
    doi_tuong_id: 'x1',
    ly_do: 'lua_dao',
    mo_ta: 'Trường hợp: Spam, quảng cáo lừa đảo',
  });
  expect(onDaGui).toHaveBeenCalled();
});

test('báo cáo người dùng bắt buộc mô tả', async () => {
  await ve('tai_khoan');

  await fireEvent.press(screen.getByText('Lý do khác'));
  await fireEvent.press(screen.getByLabelText('Gửi báo cáo'));
  expect(gui).not.toHaveBeenCalled();
});

test('nút quay lại lùi từng bước rồi về menu trước', async () => {
  const onQuayLai = jest.fn();
  const client = new QueryClient();
  await render(
    <QueryClientProvider client={client}>
      <BaoCaoSheet
        doiTuong={{ loai: 'bai_viet', id: 'x1' }}
        onClose={jest.fn()}
        onQuayLai={onQuayLai}
      />
    </QueryClientProvider>,
  );

  await fireEvent.press(screen.getByText('Quyền riêng tư'));
  await fireEvent.press(screen.getByLabelText('Quay lại'));
  expect(screen.getByText('Lý do khác')).toBeTruthy();
  expect(onQuayLai).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByLabelText('Quay lại'));
  expect(onQuayLai).toHaveBeenCalled();
});

test('nhóm hiển thị theo đối tượng', () => {
  const ids = (loai: 'bai_viet' | 'tai_khoan', pt = false) =>
    layNhomLyDo(loai, pt).map((n) => n.id);

  expect(ids('bai_viet', true)).toContain('ban_quyen');
  expect(ids('bai_viet', true)).not.toContain('quan_he_pt');
  expect(ids('tai_khoan')).not.toContain('quan_he_pt');
  expect(ids('tai_khoan', true)).toContain('quan_he_pt');
});
