import { fireEvent, render, screen } from '@testing-library/react-native';
import { TheTrangThaiKiemDuyet } from '../components/the-trang-thai-kiem-duyet';
import type { TrangThaiKiemDuyetDto } from '../types';

const baseDto: TrangThaiKiemDuyetDto = {
  file_id: '0193f0a0-0000-7000-8000-000000000001',
  trang_thai_kiem_duyet: 'cho_kiem_duyet',
  ma_ly_do: null,
  thong_diep: 'Đang kiểm duyệt',
  co_the_khieu_nai: false,
  da_khieu_nai: false,
  ngay_duyet: null,
};

describe('TheTrangThaiKiemDuyet', () => {
  it('hiện thông báo Đang kiểm duyệt và cho phép rời màn hình', async () => {
    await render(<TheTrangThaiKiemDuyet trangThai={baseDto} />);
    expect(screen.getByText('Đang kiểm duyệt')).toBeTruthy();
    expect(
      screen.getByText('Bạn có thể rời màn hình, hệ thống sẽ tự động cập nhật khi hoàn tất.'),
    ).toBeTruthy();
  });

  it('ẩn thẻ khi tệp đã được duyệt', async () => {
    await render(
      <TheTrangThaiKiemDuyet
        trangThai={{ ...baseDto, trang_thai_kiem_duyet: 'da_duyet', thong_diep: 'Đã duyệt' }}
      />,
    );
    expect(screen.queryByTestId('the-trang-thai-kiem-duyet')).toBeNull();
  });

  it('cho phép gửi yêu cầu xem xét lại khi bị từ chối và kiểm tra độ dài tối thiểu', async () => {
    const onGui = jest.fn();
    await render(
      <TheTrangThaiKiemDuyet
        trangThai={{
          ...baseDto,
          trang_thai_kiem_duyet: 'tu_choi',
          thong_diep: 'Nội dung không đáp ứng tiêu chuẩn cộng đồng.',
          co_the_khieu_nai: true,
        }}
        onGuiKhieuNai={onGui}
      />,
    );

    await fireEvent.press(screen.getByTestId('btn-mo-khieu-nai'));
    await fireEvent.changeText(screen.getByTestId('input-ly-do-khieu-nai'), 'ngắn');
    await fireEvent.press(screen.getByTestId('btn-gui-khieu-nai'));
    expect(onGui).not.toHaveBeenCalled();
    expect(screen.getByText('Vui lòng nhập lý do tối thiểu 5 ký tự.')).toBeTruthy();

    await fireEvent.changeText(
      screen.getByTestId('input-ly-do-khieu-nai'),
      'Đây là ảnh tập gym hợp lệ mặc sports bra.',
    );
    await fireEvent.press(screen.getByTestId('btn-gui-khieu-nai'));
    expect(onGui).toHaveBeenCalledWith('Đây là ảnh tập gym hợp lệ mặc sports bra.');
  });
});
