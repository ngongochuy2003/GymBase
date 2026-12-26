import { Badge, Button } from '@gymbase/web-shared/ui';
import { Image } from 'lucide-react';
import { useState } from 'react';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { ChiTietTepDialog } from '@/features/kiem-duyet';
import { LOAI_DOI_TUONG } from '../config/nhan-bao-cao';
import type { BaoCao } from '../types';

/** Đúng nội dung bị báo cáo: chữ, tệp đính kèm và người đăng. */
export function NoiDungBiBaoCao({ baoCao }: { baoCao: BaoCao }) {
  const { doi_tuong, loai_doi_tuong } = baoCao;
  const [tepDangXem, setTepDangXem] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-muted p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">
          {LOAI_DOI_TUONG.get(loai_doi_tuong).label} của
        </span>
        <NguoiDungLink nguoi={doi_tuong.chu_so_huu} />
        {!doi_tuong.ton_tai && <Badge>Đã xóa</Badge>}
        {doi_tuong.ton_tai && !doi_tuong.dang_hien && <Badge variant="info">Đang ẩn</Badge>}
      </div>
      {doi_tuong.noi_dung && (
        <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words">
          {doi_tuong.noi_dung}
        </p>
      )}
      {doi_tuong.tep_tin_ids.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {doi_tuong.tep_tin_ids.map((id, index) => (
            <Button key={id} variant="outline" size="sm" onClick={() => setTepDangXem(id)}>
              <Image aria-hidden />
              Xem tệp {index + 1}
            </Button>
          ))}
        </div>
      )}
      {tepDangXem && <ChiTietTepDialog fileId={tepDangXem} onClose={() => setTepDangXem(null)} />}
    </div>
  );
}
