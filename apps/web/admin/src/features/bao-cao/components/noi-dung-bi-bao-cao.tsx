import { Badge, Button } from '@gymbase/web-shared/ui';
import { Image } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { NguoiDungLink } from '@/core/components/nguoi-dung-link';
import { ChiTietTepDialog } from '@/features/kiem-duyet';
import { LOAI_DOI_TUONG } from '../config/nhan-bao-cao';
import type { BaoCao } from '../types';

/** Đúng nội dung bị báo cáo: chữ, tệp đính kèm và người đăng. */
export function NoiDungBiBaoCao({ baoCao }: { baoCao: BaoCao }) {
  const { doi_tuong, loai_doi_tuong, ban_chup } = baoCao;
  // Chỉ hiện bản chụp khi nội dung bây giờ đã khác lúc bị báo cáo.
  const daDoi =
    ban_chup !== null &&
    (ban_chup.noi_dung !== doi_tuong.noi_dung ||
      ban_chup.tep_tin_ids.join() !== doi_tuong.tep_tin_ids.join());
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
      {loai_doi_tuong === 'tai_khoan' && (
        <span className="font-medium">
          {doi_tuong.noi_dung ? 'Phần giới thiệu trên hồ sơ' : 'Hồ sơ không có phần giới thiệu.'}
        </span>
      )}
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
      {loai_doi_tuong === 'tuong_tac_bai_viet' && doi_tuong.bai_viet_id && (
        <Link
          className="w-fit font-medium text-primary underline-offset-4 hover:underline"
          to={`/bai-viet?muc=binh-luan&bai_viet_id=${encodeURIComponent(doi_tuong.bai_viet_id)}`}
        >
          Xem các bình luận của bài này
        </Link>
      )}
      {daDoi && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <span className="font-medium">Lúc bị báo cáo (nội dung đã thay đổi)</span>
          {ban_chup.noi_dung && (
            <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words">
              {ban_chup.noi_dung}
            </p>
          )}
          {ban_chup.tep_tin_ids.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {ban_chup.tep_tin_ids.map((id, index) => (
                <Button key={id} variant="outline" size="sm" onClick={() => setTepDangXem(id)}>
                  <Image aria-hidden />
                  Xem tệp cũ {index + 1}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      {tepDangXem && <ChiTietTepDialog fileId={tepDangXem} onClose={() => setTepDangXem(null)} />}
    </div>
  );
}
