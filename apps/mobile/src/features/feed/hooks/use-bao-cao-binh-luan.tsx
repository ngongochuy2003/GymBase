import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useOptionalSession } from '@/core/auth/session';
import { BaoCaoSheet } from '@/features/kiem-duyet';
import { DongChon, TheDong, ToPhuDuoi } from '@/shared/components/to-phu-duoi';
import type { BinhLuanDto } from '../api/feed-api';
import { COMMENTS_QUERY_KEY } from './use-post-comments';

/** Tùy chọn và báo cáo bình luận, dùng chung cho bảng bình luận và chi tiết bài. `overlays` đặt cùng cửa sổ với danh sách. */
export function useBaoCaoBinhLuan() {
  const queryClient = useQueryClient();
  const taiKhoanId = useOptionalSession()?.user?.id;
  const [tuyChon, setTuyChon] = useState<BinhLuanDto | null>(null);
  const [baoCao, setBaoCao] = useState<BinhLuanDto | null>(null);
  // Ẩn ngay trên máy; các lần tải sau server đã lọc bình luận người này báo cáo.
  const [daBaoCao, setDaBaoCao] = useState<ReadonlySet<string>>(new Set());

  /** Trả `undefined` cho bình luận của mình để không hiện nút tùy chọn. */
  const layTuyChon = useCallback(
    (comment: BinhLuanDto) => (comment.tai_khoan_id === taiKhoanId ? undefined : setTuyChon),
    [taiKhoanId],
  );

  const overlays = (
    <>
      {tuyChon ? (
        <ToPhuDuoi tieuDe="Tùy chọn" onClose={() => setTuyChon(null)}>
          <TheDong>
            <DongChon
              nhan="Báo cáo bình luận"
              icon="flag-outline"
              onPress={() => {
                setBaoCao(tuyChon);
                setTuyChon(null);
              }}
            />
          </TheDong>
        </ToPhuDuoi>
      ) : null}
      <BaoCaoSheet
        doiTuong={baoCao ? { loai: 'tuong_tac_bai_viet', id: baoCao.id } : null}
        onClose={() => setBaoCao(null)}
        onQuayLai={() => {
          setTuyChon(baoCao);
          setBaoCao(null);
        }}
        onDaGui={() => {
          setDaBaoCao((cu) => new Set(cu).add(baoCao!.id));
          void queryClient.invalidateQueries({ queryKey: COMMENTS_QUERY_KEY });
        }}
      />
    </>
  );

  return { daBaoCao, layTuyChon, overlays };
}
