import {
  chiaLuoi,
  dinhDangDongHo,
  kieuDongCuocGoi,
  layThongTinThamGia,
  nhanTrangThaiMan,
  tenNguoiTrongPhong,
  type NguoiPhong,
} from '@/features/cuoc-goi/logic/hien-thi';

describe('hiển thị cuộc gọi', () => {
  it('đồng hồ cuộc gọi mm:ss, quá một giờ thì h:mm:ss', () => {
    expect(dinhDangDongHo(0)).toBe('00:00');
    expect(dinhDangDongHo(65_000)).toBe('01:05');
    expect(dinhDangDongHo(3_725_000)).toBe('1:02:05');
  });

  it('thời gian âm hoặc lỗi coi như 0', () => {
    expect(dinhDangDongHo(-5)).toBe('00:00');
    expect(dinhDangDongHo(Number.NaN)).toBe('00:00');
  });

  it('nhãn màn gọi theo pha và kết quả', () => {
    expect(nhanTrangThaiMan({ pha: 'dang_goi_di' })).toBe('Đang gọi...');
    expect(nhanTrangThaiMan({ pha: 'dang_nghe' })).toBe('Đang kết nối...');
    expect(nhanTrangThaiMan({ pha: 'dang_noi' }, '02:10')).toBe('02:10');
    expect(nhanTrangThaiMan({ pha: 'ket_thuc', ketQua: 'ban' })).toBe('Máy bận');
    expect(nhanTrangThaiMan({ pha: 'ket_thuc', ketQua: 'nho' })).toBe('Không trả lời');
    expect(nhanTrangThaiMan({ pha: 'ket_thuc', ketQua: 'tu_choi' })).toBe('Đã bị từ chối');
    expect(nhanTrangThaiMan({ pha: 'ket_thuc', ketQua: 'loi' })).toBe('Cuộc gọi bị lỗi');
    expect(nhanTrangThaiMan({ pha: 'ket_thuc', ketQua: 'hoan_thanh' })).toBe(
      'Cuộc gọi đã kết thúc',
    );
  });

  it('dòng cuộc gọi trong khung chat: biểu tượng và màu theo nội dung server ghi', () => {
    expect(kieuDongCuocGoi('Cuộc gọi video 5 phút')).toEqual({ icon: 'videocam', loi: false });
    expect(kieuDongCuocGoi('Cuộc gọi thoại 30 giây')).toEqual({ icon: 'call', loi: false });
    expect(kieuDongCuocGoi('Cuộc gọi nhỡ')).toEqual({ icon: 'call', loi: true });
    expect(kieuDongCuocGoi('Cuộc gọi bị từ chối')).toEqual({ icon: 'call', loi: true });
    expect(kieuDongCuocGoi('Máy bận')).toEqual({ icon: 'call', loi: true });
    expect(kieuDongCuocGoi('Cuộc gọi đã hủy')).toEqual({ icon: 'call', loi: true });
    expect(kieuDongCuocGoi('Cuộc gọi bị lỗi')).toEqual({ icon: 'call', loi: true });
    expect(kieuDongCuocGoi(null)).toEqual({ icon: 'call', loi: false });
  });
});

describe('gọi nhóm: nút Tham gia và lưới người', () => {
  const cuoc = (rieng: Partial<import('@/features/cuoc-goi/types').CuocGoi> = {}) =>
    ({ id: 'cg', loai: 'video', trang_thai: 'dang_goi', ...rieng }) as import('@/features/cuoc-goi/types').CuocGoi;

  it('hiện Tham gia khi cuộc còn diễn ra và mình đang rảnh', () => {
    expect(layThongTinThamGia(cuoc(), { pha: 'khong' })).toEqual({
      maCuocGoi: 'cg',
      loai: 'video',
      nhan: 'Nhóm đang gọi video',
    });
    expect(layThongTinThamGia(cuoc({ loai: 'thoai' }), { pha: 'khong' })?.nhan).toBe(
      'Nhóm đang gọi thoại',
    );
    expect(layThongTinThamGia(cuoc({ trang_thai: 'do_chuong' }), { pha: 'khong' })).not.toBeNull();
  });

  it('không hiện khi không có cuộc, đã kết thúc, hoặc mình đang trong một cuộc gọi', () => {
    expect(layThongTinThamGia(null, { pha: 'khong' })).toBeNull();
    expect(layThongTinThamGia(cuoc({ trang_thai: 'ket_thuc' }), { pha: 'khong' })).toBeNull();
    expect(layThongTinThamGia(cuoc(), { pha: 'dang_noi', maCuocGoi: 'cg' })).toBeNull();
    expect(layThongTinThamGia(cuoc(), { pha: 'dang_goi_di', maCuocGoi: 'khac' })).toBeNull();
  });

  const nguoi = (id: string, rieng: Partial<NguoiPhong> = {}): NguoiPhong => ({
    id,
    ten: id,
    laToi: false,
    mic: true,
    coHinh: false,
    dangNoi: false,
    ...rieng,
  });

  it('ô lớn: người được ghim, rồi người đang nói, rồi người khác có hình, rồi người khác, rồi mình', () => {
    const toi = nguoi('toi', { laToi: true, coHinh: true });
    const a = nguoi('a');
    const b = nguoi('b', { coHinh: true });
    const c = nguoi('c', { dangNoi: true });
    expect(chiaLuoi([toi, a, b, c], 'a').chinh?.id).toBe('a');
    expect(chiaLuoi([toi, a, b, c]).chinh?.id).toBe('c');
    expect(chiaLuoi([toi, a, b]).chinh?.id).toBe('b');
    expect(chiaLuoi([toi, a]).chinh?.id).toBe('a');
    expect(chiaLuoi([toi]).chinh?.id).toBe('toi');
    expect(chiaLuoi([]).chinh).toBeUndefined();
  });

  it('ô nhỏ là những người còn lại, mình xếp cuối; ghim người đã rời thì bỏ ghim', () => {
    const toi = nguoi('toi', { laToi: true });
    const a = nguoi('a');
    const b = nguoi('b');
    expect(chiaLuoi([toi, a, b], 'b').phu.map((n) => n.id)).toEqual(['a', 'toi']);
    expect(chiaLuoi([toi, a, b], 'da-roi').chinh?.id).toBe('a');
  });

  it('tên người trong phòng lấy từ thành viên nhóm, mình là "Bạn"', () => {
    const tv = [{ tai_khoan_id: 'a', ten_hien_thi: 'An' }];
    expect(tenNguoiTrongPhong('a', false, tv)).toBe('An');
    expect(tenNguoiTrongPhong('x', false, tv)).toBe('Thành viên cũ');
    expect(tenNguoiTrongPhong('a', true, tv)).toBe('Bạn');
    expect(tenNguoiTrongPhong('x', false, undefined)).toBe('Thành viên');
  });
});
