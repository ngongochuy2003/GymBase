import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { TheLoTrinhQuanLy } from '@/features/lo-trinh/components/the-lo-trinh-quan-ly';
import { datThongBaoSuaKeHoach } from '@/features/lo-trinh/data/danh-gia-check-in-store';
import { taoDuLieuMau } from '@/features/lo-trinh/data/seed';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import type { NhiemVuNhom, ThanhVienLoTrinh } from '@/features/lo-trinh/types';
import { HopThoaiDongLoTrinh } from '@/features/lo-trinh/components/quan-ly/hop-thoai-dong-lo-trinh';
import {
  moTaTienDoNhiemVu,
  soNguoiDuocBaoKhiDong,
  thanhVienConTrongNhom,
  trangThaiNhiemVuNhom,
} from '@/features/lo-trinh/utils/nhiem-vu-nhom';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { AppProviders } from '@/providers/app-providers';
import { gaLapChiTietLoTrinh } from '../test-helpers/gia-lap-chi-tiet-lo-trinh';

// Animation chạy trên luồng UI của native; trong test dùng bản giả để giá trị đổi ngay (xem reanimated-mock.js).
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockPush.mockClear();
  gaLapChiTietLoTrinh();
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const TV = (id: string, thamGia: ThanhVienLoTrinh['thamGia'] = 'tham_gia'): ThanhVienLoTrinh => ({
  id,
  ten: id,
  thamGia,
});
const NV = (daCheckIn: string[]): NhiemVuNhom => ({
  id: 'n',
  loai: 'bua_an',
  tieuDe: 'Bữa trưa',
  moTa: 'Chờ học viên check-in',
  gio: '12:00',
  moc: 'cho_check_in',
  daCheckIn,
});

/**
 * Chờ HTTP giả và animation. Vài lượt vì query nhiệm vụ chỉ chạy sau khi màn vẽ xong đầu màn (và phiên khách của test xóa
 * cache một lần); không chạy hết timer được vì nhiệm vụ tải lại theo phút.
 */
async function choTai() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
  }
}

describe('trạng thái nhiệm vụ chung của nhóm', () => {
  test('xong khi mọi thành viên đang tham gia đã check-in, chưa thì theo mốc giờ', () => {
    const nhom = [TV('a'), TV('b')];
    expect(trangThaiNhiemVuNhom(NV(['a', 'b']), nhom)).toBe('da_hoan_thanh');
    expect(trangThaiNhiemVuNhom(NV(['a']), nhom)).toBe('cho_check_in');
    expect(trangThaiNhiemVuNhom(NV([]), nhom)).toBe('cho_check_in');
  });

  test('người chưa chấp nhận lời mời hoặc đã rời không chặn việc hoàn thành', () => {
    const nhom = [TV('a'), TV('b', 'cho_chap_nhan'), TV('c', 'cham_dut'), TV('d', 'tu_choi')];
    expect(trangThaiNhiemVuNhom(NV(['a']), nhom)).toBe('da_hoan_thanh');
  });

  test('không có ai đang tham gia thì không tính là xong', () => {
    expect(trangThaiNhiemVuNhom(NV([]), [TV('a', 'cho_chap_nhan')])).toBe('cho_check_in');
  });

  test('dòng phụ: mô tả khi chưa ai check-in, n/m với nhóm, xong thì báo cả nhóm', () => {
    const nhom = [TV('a'), TV('b'), TV('c')];
    expect(moTaTienDoNhiemVu(NV([]), nhom, true)).toBe('Chờ học viên check-in');
    expect(moTaTienDoNhiemVu(NV(['a']), nhom, true)).toBe('1/3 đã check-in');
    expect(moTaTienDoNhiemVu(NV(['a', 'b', 'c']), nhom, true)).toBe('Cả nhóm đã check-in');
    expect(moTaTienDoNhiemVu(NV(['a']), [TV('a')], false)).toBe('Đã check-in');
  });
});

async function moManHinh(id: string) {
  await render(
    <AppProviders>
      <ChiTietLoTrinhHocVienScreen id={id} />
    </AppProviders>,
  );
  await choTai();
}

describe('PT-03 lộ trình đơn', () => {
  test('vừa lưu bản sửa thì hiện toast kế hoạch áp dụng từ ngày mai rồi tự ẩn', async () => {
    await moManHinh('ql-1');
    await act(() => datThongBaoSuaKeHoach('ql-1', true));

    expect(screen.getByText('Đã lưu kế hoạch. Thay đổi áp dụng từ ngày mai.')).toBeTruthy();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(screen.queryByText('Đã lưu kế hoạch. Thay đổi áp dụng từ ngày mai.')).toBeNull();
  });

  test('"Chỉnh sửa kế hoạch" mở PT-06 của đúng lộ trình', async () => {
    await moManHinh('ql-1');
    await fireEvent.press(screen.getByLabelText('Chỉnh sửa kế hoạch'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/sua-lo-trinh', params: { id: 'ql-1' } });
  });

  test('hiện học viên, PT, tuần, công việc hôm nay với nhãn trạng thái, check-in chờ duyệt', async () => {
    await moManHinh('ql-1');
    expect(screen.getByText('Chi tiết lộ trình học viên')).toBeTruthy();
    expect(screen.getByText('Tăng 10 kg trong 3 tháng')).toBeTruthy();
    expect(screen.getByText('Nguyễn Văn Minh')).toBeTruthy();
    expect(screen.getByText('PT phụ trách')).toBeTruthy();
    expect(screen.getByText(/^Tuần \d+\/12$/)).toBeTruthy();
    // Lượt tham gia là vòng màu quanh avatar (đọc được qua nhãn truy cập), không còn nhãn chữ làm thêm dòng.
    expect(screen.getByLabelText(/^Nguyễn Văn Minh, (đang tham gia|chờ chấp nhận)$/)).toBeTruthy();
    expect(screen.queryByText('Đang tham gia')).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    // Lộ trình đơn không có danh sách thành viên để mở.
    expect(screen.queryByLabelText(/^Thành viên/)).toBeNull();

    expect(screen.getByText('Lịch trình hôm nay')).toBeTruthy();
    expect(screen.getByText('Đã hoàn thành')).toBeTruthy();
    expect(screen.getByText('Chờ check-in')).toBeTruthy();
    expect(screen.getByText('Sắp tới 17:30')).toBeTruthy();

    expect(screen.getByText('Check-in (2)')).toBeTruthy();
    expect(screen.getByLabelText('Xem Bữa trưa của Nguyễn Văn Minh')).toBeTruthy();
    expect(screen.getByText('Hoạt động gần đây')).toBeTruthy();
  });

  test('ba tab chuyển nội dung', async () => {
    await moManHinh('ql-1');
    await fireEvent.press(screen.getByRole('tab', { name: 'Kế hoạch' }));
    expect(screen.getByText('Kế hoạch dinh dưỡng')).toBeTruthy();
    expect(screen.getByText('3 bữa mỗi ngày')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Thứ 2 • Upper A'));
    expect(screen.getByText('• Đẩy ngực với tạ đòn — 4 set × 8–10 rep')).toBeTruthy();
    expect(screen.queryByText('Lịch trình hôm nay')).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Tiến độ' }));
    await choTai();
    expect(screen.getByRole('tab', { name: 'Tiến độ', selected: true })).toBeTruthy();
    expect(screen.queryByText('Kế hoạch dinh dưỡng')).toBeNull();
  });
});

describe('PT-03 lộ trình nhóm', () => {
  test('trạng thái là của cả nhóm, thành viên đã check-in hiện bằng ảnh đại diện nhỏ', async () => {
    await moManHinh('ql-3');
    expect(screen.getByText('Nhóm 5 người')).toBeTruthy();
    expect(screen.getByText('4 đang tham gia')).toBeTruthy();

    // Bữa sáng: cả 4 người đang tham gia đã check-in nên cả nhóm hoàn thành.
    expect(screen.getByText('Cả nhóm đã check-in')).toBeTruthy();
    expect(screen.getByText('Đã hoàn thành')).toBeTruthy();
    expect(screen.getByLabelText('4 người đã check-in')).toBeTruthy();
    // Bữa trưa: mới 2/4 người nên cả nhóm vẫn "Chờ check-in".
    expect(screen.getByText('2/4 đã check-in')).toBeTruthy();
    expect(screen.getByText('Chờ check-in')).toBeTruthy();
    expect(screen.getByLabelText('2 người đã check-in')).toBeTruthy();
  });

  test('check-in chờ duyệt ghi tên học viên; mở danh sách thành viên thấy trạng thái tham gia', async () => {
    await moManHinh('ql-3');
    expect(screen.getByText('Check-in (5)')).toBeTruthy();
    // 5 check-in chia cho 4 người nên Lê Hoàng Nam có hai bản.
    expect(screen.getAllByLabelText('Xem Bữa trưa của Lê Hoàng Nam')).toHaveLength(2);
    expect(screen.getByLabelText('Xem Buổi tập Upper A của Phạm Thu Hà')).toBeTruthy();

    expect(screen.queryByText('Chờ chấp nhận')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Thành viên, nhóm 5 người'));
    expect(screen.getByText('Ngô Tuấn Kiệt')).toBeTruthy();
    expect(screen.getByText('Chờ chấp nhận')).toBeTruthy();
    expect(screen.getAllByText('Đang tham gia')).toHaveLength(4);
  });
});

/**
 * Đóng lộ trình giả: POST thành công thì các lần đọc sau của lộ trình đó trả trạng thái đã đóng và không còn việc hôm
 * nay. `maLoTrinh` khác id mẫu để thử lộ trình thật (không có dữ liệu mẫu).
 */
function gaLapDong({ maLoTrinh = 'ql-1' } = {}) {
  const get = gaLapChiTietLoTrinh();
  const goc = get.getMockImplementation()!;
  let daDong: { ket_qua: string; ly_do: string } | undefined;
  get.mockImplementation(async (url, cauHinh) => {
    const res = (await goc(url.replace(maLoTrinh, 'ql-1'), cauHinh)) as { data: object };
    if (url === `/lo-trinh/${maLoTrinh}`) {
      return {
        data: {
          ...res.data,
          id: maLoTrinh,
          ...(daDong && { trang_thai: daDong.ket_qua, ly_do_dong: daDong.ly_do }),
        },
      };
    }
    if (daDong && url.endsWith('/nhiem-vu')) {
      return { data: { cac_ngay: [{ ngay: homNayVietNam(), nhiem_vu: [] }] } };
    }
    return res;
  });
  return jest.spyOn(getMobClient(), 'post').mockImplementation(async (_url, body) => {
    daDong = body as { ket_qua: string; ly_do: string };
    return { data: undefined };
  });
}

async function moHopDong() {
  await fireEvent.press(screen.getByLabelText('Tùy chọn lộ trình'));
  await fireEvent.press(screen.getByLabelText('Đóng lộ trình'));
}

describe('hộp xác nhận đóng nói đúng người được báo', () => {
  const hop = (soDuocBao: number) =>
    render(
      <AppProviders>
        <HopThoaiDongLoTrinh
          hien
          tenLoTrinh="Tăng cơ"
          soDuocBao={soDuocBao}
          dangGui={false}
          onHuy={jest.fn()}
          onXacNhan={jest.fn()}
        />
      </AppProviders>,
    );

  test('đếm người đang tham gia và người có lời mời chờ, trừ người đóng', () => {
    const nhom = [TV('a'), TV('b', 'cho_chap_nhan'), TV('c', 'cham_dut'), TV('d', 'tu_choi')];
    expect(soNguoiDuocBaoKhiDong(nhom, 'pt')).toBe(2);
    expect(soNguoiDuocBaoKhiDong([TV('c', 'cham_dut')], 'pt')).toBe(0);
  });

  test('lộ trình tự tạo: người đóng cũng là thành viên duy nhất nên không ai được báo', () => {
    expect(soNguoiDuocBaoKhiDong([TV('toi')], 'toi')).toBe(0);
  });

  test('lộ trình tự tạo mà vẫn có người khác tham gia hoặc được mời thì họ được báo', () => {
    const lo = [TV('toi'), TV('khac'), TV('moi', 'cho_chap_nhan')];
    expect(soNguoiDuocBaoKhiDong(lo, 'toi')).toBe(2);
  });

  test('một người được báo thì nói học viên sẽ nhận thông báo', async () => {
    await hop(1);
    expect(screen.getByText(/; học viên sẽ nhận thông báo/)).toBeTruthy();
  });

  test('nhiều người được báo thì nói cả n học viên', async () => {
    await hop(3);
    expect(screen.getByText(/cả 3 học viên sẽ nhận thông báo/)).toBeTruthy();
  });

  test('không ai được báo thì không nói có thông báo', async () => {
    await hop(0);
    expect(screen.getByText(/Sau khi đóng, lộ trình chỉ để xem/)).toBeTruthy();
    expect(screen.queryByText(/nhận thông báo/)).toBeNull();
  });
});

describe('đóng lộ trình (N28)', () => {
  test('bắt buộc nhập lý do; đóng qua API xong thì lộ trình chỉ xem', async () => {
    const post = gaLapDong();
    await moManHinh('ql-1');
    expect(screen.getByLabelText('Chỉnh sửa kế hoạch').props.accessibilityState.disabled).toBe(
      false,
    );

    await moHopDong();
    expect(screen.getByText('Đóng lộ trình?')).toBeTruthy();

    // Thiếu lý do thì không gọi API.
    await fireEvent.press(screen.getByLabelText('Xác nhận đóng lộ trình'));
    expect(screen.getByText('Vui lòng nhập lý do đóng lộ trình.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('radio', { name: 'Thất bại' }));
    await fireEvent.changeText(
      screen.getByLabelText('Lý do đóng lộ trình'),
      '  Học viên nghỉ tập ',
    );
    await fireEvent.press(screen.getByLabelText('Xác nhận đóng lộ trình'));
    await choTai();

    expect(post).toHaveBeenCalledWith('/lo-trinh/ql-1/dong', {
      ket_qua: 'that_bai',
      ly_do: 'Học viên nghỉ tập',
    });
    expect(screen.queryByText('Đóng lộ trình?')).toBeNull();
    expect(screen.getByText('Lộ trình đã đóng: thất bại')).toBeTruthy();
    expect(screen.getByText(/Lý do: Học viên nghỉ tập/)).toBeTruthy();
    expect(screen.getByText('Thất bại')).toBeTruthy();
    expect(screen.getByText('Lộ trình không còn nhiệm vụ hôm nay.')).toBeTruthy();
    expect(screen.getByLabelText('Chỉnh sửa kế hoạch').props.accessibilityState.disabled).toBe(
      true,
    );
    expect(screen.queryByLabelText('Tùy chọn lộ trình')).toBeNull();
  });

  test('server từ chối thì giữ hộp thoại, lý do đã nhập và hiện lỗi; hủy rồi mở lại thì hết lỗi', async () => {
    const post = gaLapDong();
    post.mockRejectedValue(new ApiError('Chỉ người quản lý lộ trình đóng được.', 403));
    await moManHinh('ql-1');

    await moHopDong();
    await fireEvent.changeText(screen.getByLabelText('Lý do đóng lộ trình'), 'Đã đạt mục tiêu');
    await fireEvent.press(screen.getByLabelText('Xác nhận đóng lộ trình'));
    await choTai();

    expect(screen.getByText('Chỉ người quản lý lộ trình đóng được.')).toBeTruthy();
    expect(screen.getByLabelText('Lý do đóng lộ trình').props.value).toBe('Đã đạt mục tiêu');
    expect(post).toHaveBeenCalledWith('/lo-trinh/ql-1/dong', {
      ket_qua: 'hoan_thanh',
      ly_do: 'Đã đạt mục tiêu',
    });

    await fireEvent.press(screen.getByLabelText('Hủy'));
    await moHopDong();
    expect(screen.queryByText('Chỉ người quản lý lộ trình đóng được.')).toBeNull();
  });

  test('lộ trình không có dữ liệu mẫu cũng đóng được', async () => {
    const post = gaLapDong({ maLoTrinh: 'lo-trinh-that' });
    await moManHinh('lo-trinh-that');

    await moHopDong();
    await fireEvent.changeText(screen.getByLabelText('Lý do đóng lộ trình'), 'Đã đạt mục tiêu');
    await fireEvent.press(screen.getByLabelText('Xác nhận đóng lộ trình'));
    await choTai();

    expect(post).toHaveBeenCalledWith('/lo-trinh/lo-trinh-that/dong', {
      ket_qua: 'hoan_thanh',
      ly_do: 'Đã đạt mục tiêu',
    });
    expect(screen.getByText('Lộ trình đã hoàn thành')).toBeTruthy();
  });

  test('lộ trình đã đóng sẵn: báo chỉ xem, không có menu đóng', async () => {
    await moManHinh('ql-5');
    expect(screen.getByText('Lộ trình đã đóng: thất bại')).toBeTruthy();
    expect(screen.getByText(/Lý do: Học viên nghỉ tập do bận công việc/)).toBeTruthy();
    expect(screen.queryByLabelText('Tùy chọn lộ trình')).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
  });

  test('lộ trình hoàn thành cũng chỉ xem', async () => {
    await moManHinh('ql-4');
    expect(screen.getByText('Lộ trình đã hoàn thành')).toBeTruthy();
    expect(screen.getByLabelText('Chỉnh sửa kế hoạch').props.accessibilityState.disabled).toBe(
      true,
    );
  });

  test('không tìm thấy lộ trình thì báo lỗi', async () => {
    await moManHinh('khong-co');
    expect(screen.getByText('Không tìm thấy lộ trình.')).toBeTruthy();
  });
});

describe('PT-01 nối sang PT-03', () => {
  test('"Xem chi tiết" trên thẻ mở chi tiết đúng lộ trình', async () => {
    const lo = taoDuLieuMau(new Date()).quanLy[2];
    if (!lo) throw new Error('thiếu lộ trình mẫu');
    await render(
      <AppProviders>
        <TheLoTrinhQuanLy loTrinh={lo} homNay={new Date()} />
      </AppProviders>,
    );
    await fireEvent.press(screen.getByLabelText(`Xem chi tiết ${lo.ten}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/chi-tiet-hoc-vien',
      params: { id: lo.id },
    });
  });
});

test('nhóm chỉ đếm người còn trong nhóm, như thẻ ở danh sách', () => {
  const nhom = [TV('a'), TV('b', 'cho_chap_nhan'), TV('c', 'cham_dut'), TV('d', 'tu_choi'), TV('e', 'da_huy')];
  expect(thanhVienConTrongNhom(nhom).map((t) => t.id)).toEqual(['a', 'b']);
});
