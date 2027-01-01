import { waitFor } from '@testing-library/react-native';
import { ApiError } from '../src/core/api/api-error';
import { taoKhoDangGui } from '../src/features/tin-nhan/logic/kho-dang-gui';
import type { GuiTinNhanInput, TinNhan } from '../src/features/tin-nhan/types';

const daGui = (i: GuiTinNhanInput, hoiThoai = 'c1') =>
  ({ id: `s-${i.ma_tin_nhan_client}`, cuoc_tro_chuyen_id: hoiThoai }) as TinNhan;

function taoKho(gui: (i: GuiTinNhanInput) => Promise<TinNhan>) {
  let giay = 0;
  return taoKhoDangGui({
    gui,
    taiTep: jest.fn(),
    khiDaGui: jest.fn(),
    now: () => new Date(Date.UTC(2026, 11, 30, 8, 0, giay++)),
  });
}

describe('tin bị server từ chối hẳn', () => {
  it('chỉ tin đó lỗi kèm lý do, tin sau và tin soạn thêm vẫn gửi', async () => {
    const kho = taoKho(async (i) => {
      if (i.noi_dung === 'dài')
        throw new ApiError('Thông tin chưa hợp lệ.', 400, 'VALIDATION', {
          noi_dung: ['Nội dung tin nhắn tối đa 4000 ký tự.'],
        });
      return daGui(i);
    });
    kho.dua('c1', { ma_tin_nhan_client: 'a', noi_dung: 'dài', cuoc_tro_chuyen_id: 'c1' });
    kho.dua('c1', { ma_tin_nhan_client: 'b', noi_dung: '2', cuoc_tro_chuyen_id: 'c1' });

    await waitFor(() => expect(kho.lay('c1')).toHaveLength(1));
    expect(kho.lay('c1')[0]).toMatchObject({
      ma_tin_nhan_client: 'a',
      trang_thai: 'loi',
      ly_do: 'Nội dung tin nhắn tối đa 4000 ký tự.',
    });

    kho.dua('c1', { ma_tin_nhan_client: 'c', noi_dung: '3', cuoc_tro_chuyen_id: 'c1' });
    await waitFor(() => expect(kho.lay('c1').map((t) => t.ma_tin_nhan_client)).toEqual(['a']));
  });

  it.each([401, 408, 429, 500, undefined])('lỗi tạm thời (%s) vẫn dừng cả hàng đợi', async (status) => {
    const gui = jest.fn().mockRejectedValue(new ApiError('lỗi', status));
    const kho = taoKho(gui);
    kho.dua('c1', { ma_tin_nhan_client: 'a', noi_dung: '1', cuoc_tro_chuyen_id: 'c1' });
    kho.dua('c1', { ma_tin_nhan_client: 'b', noi_dung: '2', cuoc_tro_chuyen_id: 'c1' });

    await waitFor(() => expect(kho.lay('c1').map((t) => t.trang_thai)).toEqual(['loi', 'loi']));
    expect(gui).toHaveBeenCalledTimes(1);
  });
});

describe('nối hàng đợi của người nhận với id hội thoại', () => {
  it('tin lỗi gửi bằng người nhận hiện ở id hội thoại, gửi lại vào đúng hội thoại', async () => {
    let hong = true;
    const gui = jest.fn(async (i: GuiTinNhanInput) => {
      if (hong) throw new Error('mất mạng');
      return daGui(i);
    });
    const kho = taoKho(gui);
    kho.dua('moi:u2', { ma_tin_nhan_client: 'a', noi_dung: '1', nguoi_nhan_id: 'u2' });
    kho.dua('c1', { ma_tin_nhan_client: 'b', noi_dung: '2', cuoc_tro_chuyen_id: 'c1' });
    await waitFor(() => expect(kho.lay('moi:u2')[0]?.trang_thai).toBe('loi'));
    await waitFor(() => expect(kho.lay('c1')[0]?.trang_thai).toBe('loi'));

    kho.noiKhoa('moi:u2', 'c1');
    expect(kho.lay('c1').map((t) => t.ma_tin_nhan_client)).toEqual(['a', 'b']);
    expect(kho.lay('moi:u2')).toBe(kho.lay('c1'));
    expect(kho.idCuaKhoa('moi:u2')).toBe('c1');

    hong = false;
    kho.guiLai('c1');
    await waitFor(() => expect(kho.lay('c1')).toHaveLength(0));
    expect(gui).toHaveBeenLastCalledWith(expect.objectContaining({ cuoc_tro_chuyen_id: 'c1' }));
    expect(gui.mock.calls.slice(-2).map(([i]) => i.ma_tin_nhan_client)).toEqual(['a', 'b']);
  });

  it('gửi được tin đầu thì hai khóa tự nối; đăng xuất thì quên hết', async () => {
    const kho = taoKho(async (i) => {
      if (i.noi_dung === '2') throw new Error('mất mạng');
      return daGui(i);
    });
    kho.dua('moi:u2', { ma_tin_nhan_client: 'a', noi_dung: '1', nguoi_nhan_id: 'u2' });
    kho.dua('moi:u2', { ma_tin_nhan_client: 'b', noi_dung: '2', nguoi_nhan_id: 'u2' });
    await waitFor(() => expect(kho.lay('c1').map((t) => t.trang_thai)).toEqual(['loi']));

    kho.xoaTatCa();
    expect(kho.lay('c1')).toHaveLength(0);
    expect(kho.idCuaKhoa('moi:u2')).toBeUndefined();
  });

  it('nối giữa lúc hàng đợi của id đang chạy: không gửi đúp', async () => {
    let mo: () => void = () => undefined;
    const gui = jest.fn(async (i: GuiTinNhanInput) => {
      if (i.noi_dung === 'cũ' && gui.mock.calls.length === 1) throw new Error('mất mạng');
      await new Promise<void>((xong) => (mo = xong));
      return daGui(i);
    });
    const kho = taoKho(gui);
    kho.dua('moi:u2', { ma_tin_nhan_client: 'a', noi_dung: 'cũ', nguoi_nhan_id: 'u2' });
    await waitFor(() => expect(kho.lay('moi:u2')[0]?.trang_thai).toBe('loi'));
    kho.dua('c1', { ma_tin_nhan_client: 'b', noi_dung: 'mới', cuoc_tro_chuyen_id: 'c1' });

    kho.noiKhoa('moi:u2', 'c1');
    mo();
    await waitFor(() => expect(kho.lay('c1').map((t) => t.ma_tin_nhan_client)).toEqual(['a']));
    expect(gui.mock.calls.map(([i]) => i.ma_tin_nhan_client)).toEqual(['a', 'b']);
  });
});
