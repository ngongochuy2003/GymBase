import type { FilterRule } from '@gymbase/web-shared/api';
import { laNhieuCap } from '../config/loai-danh-muc';

type DieuKien = {
  loai: string;
  /** Mục cha đang mở; rỗng là đang xem cấp cao nhất. */
  capTrenId: string;
  tinhTrang: string;
  search: string;
};

const CAP_CAO_NHAT = '1';

const bang = (column: string, value: string): FilterRule => ({ column, operator: 'eq', value });

/** Loại nhiều cấp mặc định chỉ hiện cấp cao nhất; khi tìm kiếm thì tìm ở mọi cấp. */
export const taoBoLoc = ({ loai, capTrenId, tinhTrang, search }: DieuKien): FilterRule[] => [
  bang('ma_dinh_danh', loai),
  ...(capTrenId ? [bang('danh_muc_cap_tren_id', capTrenId)] : []),
  ...(!capTrenId && !search && laNhieuCap(loai) ? [bang('cap', CAP_CAO_NHAT)] : []),
  ...(tinhTrang ? [bang('tinh_trang', tinhTrang)] : []),
];
