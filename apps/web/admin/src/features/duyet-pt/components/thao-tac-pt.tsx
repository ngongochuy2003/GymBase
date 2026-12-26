import { ConfirmDialog, ReasonDialog } from '@gymbase/web-shared/components';
import { Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { LY_DO_THU_HOI_GOI_Y, LY_DO_TU_CHOI_GOI_Y } from '../config/duyet-pt';
import { useDuyetPt, useThuHoiPt, useTuChoiPt } from '../hooks/use-duyet-pt';
import type { ChiTietHoSoPt } from '../types';

type HopThoai = 'duyet' | 'tu-choi' | 'thu-hoi' | null;

const DA_XAC_MINH = 'da_xac_minh';
const BI_TU_CHOI = 'tu_choi';

/** Duyệt, từ chối, thu hồi xác minh. PT nhận thông báo trên app sau mỗi quyết định. */
export function ThaoTacPt({ pt }: { pt: ChiTietHoSoPt }) {
  const duyet = useDuyetPt();
  const tuChoi = useTuChoiPt();
  const thuHoi = useThuHoiPt();
  const [hopThoai, setHopThoai] = useState<HopThoai>(null);
  const close = () => setHopThoai(null);
  const daXacMinh = pt.trang_thai_xac_minh === DA_XAC_MINH;
  const thieuChungChi = pt.chung_chi.length === 0;

  return (
    <div className="flex flex-wrap gap-2 border-t border-border pt-5">
      {daXacMinh ? (
        <Button variant="destructive" onClick={() => setHopThoai('thu-hoi')}>
          Thu hồi xác minh
        </Button>
      ) : (
        <Button onClick={() => setHopThoai('duyet')}>Duyệt hồ sơ</Button>
      )}
      {!daXacMinh && pt.trang_thai_xac_minh !== BI_TU_CHOI && (
        <Button variant="outline" onClick={() => setHopThoai('tu-choi')}>
          Từ chối, ghi lý do
        </Button>
      )}

      <ConfirmDialog
        open={hopThoai === 'duyet'}
        onOpenChange={(open) => !open && close()}
        title={`Duyệt hồ sơ của ${pt.ten_hien_thi}`}
        description={
          thieuChungChi
            ? 'Hồ sơ này chưa có chứng chỉ nào. Nếu vẫn duyệt, người này được hiện là PT đã xác minh và mời được học viên.'
            : 'Người này được hiện là PT đã xác minh và mời được học viên vào lộ trình.'
        }
        confirmLabel={thieuChungChi ? 'Vẫn duyệt' : 'Duyệt hồ sơ'}
        onConfirm={async () => {
          await duyet.mutateAsync(pt.tai_khoan_id);
          toast.success('Đã duyệt hồ sơ PT.');
        }}
      />
      {hopThoai === 'tu-choi' && (
        <ReasonDialog
          title={`Từ chối hồ sơ của ${pt.ten_hien_thi}`}
          description="PT nhìn thấy lý do này trên app, sửa hồ sơ rồi gửi lại được."
          confirmLabel="Từ chối"
          suggestions={LY_DO_TU_CHOI_GOI_Y}
          onClose={close}
          onConfirm={async (lyDo) => {
            await tuChoi.mutateAsync({ taiKhoanId: pt.tai_khoan_id, lyDo });
            toast.success('Đã từ chối hồ sơ PT.');
          }}
        />
      )}
      {hopThoai === 'thu-hoi' && (
        <ReasonDialog
          title={`Thu hồi xác minh của ${pt.ten_hien_thi}`}
          description="Lộ trình đang chạy vẫn tiếp tục, nhưng PT không mời thêm học viên được. PT nhìn thấy lý do này trên app."
          confirmLabel="Thu hồi"
          suggestions={LY_DO_THU_HOI_GOI_Y}
          onClose={close}
          onConfirm={async (lyDo) => {
            await thuHoi.mutateAsync({ taiKhoanId: pt.tai_khoan_id, lyDo });
            toast.success('Đã thu hồi xác minh.');
          }}
        />
      )}
    </div>
  );
}
