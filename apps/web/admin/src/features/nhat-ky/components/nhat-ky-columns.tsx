import type { DataTableColumn } from '@gymbase/web-shared/components';
import { formatDateTime } from '@gymbase/web-shared/lib';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { NhanBadge } from '@/core/components/nhan-badge';
import { HANH_DONG, LOAI_DOI_TUONG } from '../config/nhan-nhat-ky';
import { soSanh, type ThayDoi } from '../lib/thay-doi';
import type { NhatKy } from '../types';

const moTaThayDoi = ({ truoc, sau }: ThayDoi) => {
  if (truoc === null) return sau;
  return sau === null ? `bỏ "${truoc}"` : `${truoc} thành ${sau}`;
};

function ChiTietThayDoi({ nhatKy }: { nhatKy: NhatKy }) {
  const thayDois = soSanh(nhatKy.loai_doi_tuong, nhatKy.du_lieu_truoc, nhatKy.du_lieu_sau);
  if (!thayDois.length) return <span className="text-muted-foreground">—</span>;
  return (
    <ul className="flex flex-col gap-1">
      {thayDois.map((thayDoi) => (
        <li key={thayDoi.ten}>
          <span className="text-muted-foreground">{thayDoi.ten}: </span>
          {moTaThayDoi(thayDoi)}
        </li>
      ))}
    </ul>
  );
}

export const NHAT_KY_COLUMNS: readonly DataTableColumn<NhatKy>[] = [
  { key: 'ngay', header: 'Thời gian', cell: (row) => formatDateTime(row.ngay_thuc_hien) },
  {
    key: 'nguoi',
    header: 'Người thực hiện',
    cell: (row) => <NguoiDungLink nguoi={row.nguoi_thuc_hien} />,
  },
  {
    key: 'hanh_dong',
    header: 'Thao tác',
    cell: (row) => <NhanBadge bo={HANH_DONG} value={row.hanh_dong} />,
  },
  {
    key: 'doi_tuong',
    header: 'Đối tượng',
    className: 'min-w-44 whitespace-normal',
    cell: (row) => (
      <>
        <p className="text-muted-foreground">{LOAI_DOI_TUONG.get(row.loai_doi_tuong).label}</p>
        <p className="font-medium">{row.ten_doi_tuong}</p>
      </>
    ),
  },
  {
    key: 'chi_tiet',
    header: 'Chi tiết',
    className: 'min-w-72 whitespace-normal break-words',
    cell: (row) => <ChiTietThayDoi nhatKy={row} />,
  },
];
