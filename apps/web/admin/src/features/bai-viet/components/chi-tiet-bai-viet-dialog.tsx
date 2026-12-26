import { DescriptionList } from '@gymbase/web-shared/components';
import { formatDateTime, formatNumber } from '@gymbase/web-shared/lib';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { NhanBadge } from '@/core/components/nhan-badge';
import { TRANG_THAI_KIEM_DUYET } from '@/core/nhan-chung';
import { ChiTietTepDialog } from '@/features/kiem-duyet';
import { TRANG_THAI_BAI_VIET } from '@/core/nhan-chung';
import { CHE_DO_HIEN_THI } from '../config/nhan-bai-viet';
import type { BaiViet, TepBaiViet } from '../types';

function DanhSachTep({ teps }: { teps: readonly TepBaiViet[] }) {
  const [dangXem, setDangXem] = useState<string | null>(null);
  if (!teps.length) return null;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border text-sm">
      {teps.map((tep, index) => (
        <li key={tep.tep_tin_id} className="flex items-center gap-3 px-4 py-2.5">
          <span className="flex-1">Tệp {index + 1}</span>
          <NhanBadge bo={TRANG_THAI_KIEM_DUYET} value={tep.trang_thai_kiem_duyet} />
          <Button variant="outline" size="sm" onClick={() => setDangXem(tep.tep_tin_id)}>
            Xem
          </Button>
        </li>
      ))}
      {dangXem && <ChiTietTepDialog fileId={dangXem} onClose={() => setDangXem(null)} />}
    </ul>
  );
}

type Props = {
  baiViet: BaiViet;
  onXemBinhLuan(): void;
  onClose(): void;
};

export function ChiTietBaiVietDialog({ baiViet, onXemBinhLuan, onClose }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bài viết</DialogTitle>
          <DialogDescription>Đăng lúc {formatDateTime(baiViet.ngay_tao)}</DialogDescription>
        </DialogHeader>
        {baiViet.noi_dung && (
          <p className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-muted p-4 text-sm">
            {baiViet.noi_dung}
          </p>
        )}
        <DanhSachTep teps={baiViet.tep} />
        <DescriptionList
          items={[
            { label: 'Tác giả', value: <NguoiDungLink nguoi={baiViet.tac_gia} /> },
            {
              label: 'Trạng thái',
              value: <NhanBadge bo={TRANG_THAI_BAI_VIET} value={baiViet.trang_thai} />,
            },
            { label: 'Ai xem được', value: CHE_DO_HIEN_THI.get(baiViet.che_do_hien_thi).label },
            { label: 'Lượt thích', value: formatNumber(baiViet.so_luot_thich) },
            { label: 'Báo cáo đang mở', value: formatNumber(baiViet.so_bao_cao_mo) },
          ]}
        />
        <Button variant="outline" className="w-fit" onClick={onXemBinhLuan}>
          Xem {formatNumber(baiViet.so_binh_luan)} bình luận
        </Button>
      </DialogContent>
    </Dialog>
  );
}
