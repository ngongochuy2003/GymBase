import { DanhSachQuyen } from '../components/danh-sach-quyen';
import { ManCon } from '../components/man-con';

export function QuyenCuocGoiScreen() {
  return (
    <ManCon tieuDe="Quyền để nhận cuộc gọi">
      <DanhSachQuyen />
    </ManCon>
  );
}
