import { describe, expect, it } from 'vitest';
import { soSanh } from '../lib/thay-doi';

describe('soSanh', () => {
  it('chỉ giữ trường đã đổi và dùng tên tiếng Việt', () => {
    expect(
      soSanh('danh_muc', { ten: 'A', dang_dung: true }, { ten: 'A', dang_dung: false }),
    ).toEqual([{ ten: 'Đang dùng', truoc: 'Có', sau: 'Không' }]);
  });

  it('thao tác chỉ có dữ liệu sau', () => {
    expect(soSanh('tai_khoan', null, { ly_do: 'Spam', ghi_chu: null })).toEqual([
      { ten: 'Lý do', truoc: null, sau: 'Spam' },
    ]);
  });

  it('dịch giá trị enum theo loại đối tượng', () => {
    expect(soSanh('ho_so_pt', { trang_thai: 'dang_xem_xet' }, { trang_thai: 'tu_choi' })).toEqual([
      { ten: 'Trạng thái', truoc: 'Chờ duyệt', sau: 'Bị từ chối' },
    ]);
    expect(soSanh('tai_khoan', null, { o_da_doi: ['ho_ten', 'email'] })).toEqual([
      { ten: 'Thông tin đã đổi', truoc: null, sau: 'Họ tên, Email' },
    ]);
  });

  it('dữ liệu lạ không làm vỡ màn', () => {
    expect(soSanh('danh_muc', 'x', [1, 2])).toEqual([]);
  });
});
