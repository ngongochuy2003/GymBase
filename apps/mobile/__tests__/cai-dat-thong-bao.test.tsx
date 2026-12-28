import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { CaiDatThongBaoScreen } from '@/features/cai-dat/screens/cai-dat-thong-bao-screen';
import { choTai, veMan } from '../test-helpers/gia-lap-check-in';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const giaLapServer = () =>
  jest.spyOn(getMobClient(), 'get').mockResolvedValue({
    data: [
      { loai_thong_bao: 'tin_nhan', bat: false },
      { loai_thong_bao: 'danh_gia', bat: true },
    ],
  });

const congTac = (nhan: string) => screen.getByLabelText(nhan);

async function gat(nhan: string, bat: boolean) {
  await act(async () => {
    fireEvent(congTac(nhan), 'valueChange', bat);
  });
  await choTai();
}

test('hiện cài đặt đã lưu trên server', async () => {
  giaLapServer();
  await veMan(<CaiDatThongBaoScreen />);
  expect(congTac('Tin nhắn mới').props.value).toBe(false);
  expect(congTac('Đánh giá check-in').props.value).toBe(true);
});

test('gạt công tắc thì lưu lên server', async () => {
  const get = giaLapServer();
  const put = jest.spyOn(getMobClient(), 'put').mockImplementation(async () => {
    get.mockResolvedValue({ data: [{ loai_thong_bao: 'danh_gia', bat: false }] });
    return { data: undefined };
  });
  await veMan(<CaiDatThongBaoScreen />);

  await gat('Đánh giá check-in', false);

  expect(put).toHaveBeenCalledWith('/thong-bao/cai-dat/danh_gia', { bat: false });
  expect(congTac('Đánh giá check-in').props.value).toBe(false);
});

test('lưu lỗi thì công tắc về như cũ và báo cho người dùng', async () => {
  giaLapServer();
  jest.spyOn(getMobClient(), 'put').mockRejectedValue(new ApiError('Mất mạng.'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await veMan(<CaiDatThongBaoScreen />);

  await gat('Đánh giá check-in', false);

  expect(congTac('Đánh giá check-in').props.value).toBe(true);
  expect(alert).toHaveBeenCalledWith('Chưa lưu được cài đặt', 'Mất mạng.');
});

test('tải lỗi thì có nút thử lại, không hiện công tắc', async () => {
  jest.spyOn(getMobClient(), 'get').mockRejectedValue(new ApiError('Máy chủ bận.', 400));
  await veMan(<CaiDatThongBaoScreen />);
  await choTai();
  await choTai();

  expect(screen.getByText('Máy chủ bận.')).toBeTruthy();
  expect(screen.getByText('Thử lại')).toBeTruthy();
  expect(screen.queryByLabelText('Tin nhắn mới')).toBeNull();
});
