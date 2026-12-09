import {
  dinhDangDongHo,
  kieuDongCuocGoi,
  nhanTrangThaiMan,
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
