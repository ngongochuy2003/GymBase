import {
  DescriptionList,
  ErrorView,
  FormAlert,
  LoadingView,
  ReasonDialog,
} from '@gymbase/web-shared/components';
import { toApiError } from '@gymbase/web-shared/api';
import { formatDateTime } from '@gymbase/web-shared/lib';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { NhanBadge } from '@/core/components/nhan-badge';
import { duongDanTaiKhoan } from '@/core/nguoi-dung';
import { MUC_DICH, QUYET_DINH, TRANG_THAI_KIEM_DUYET } from '@/core/nhan-chung';
import { layHanhDong, LY_DO_TU_CHOI_GOI_Y } from '../config/hanh-dong';
import { hienDiem } from '../config/nhan-tep';
import { useChiTietTep, useQuyetDinh } from '../hooks/use-kiem-duyet';
import type { ChiTietKiemDuyet, LichSuKiemDuyet } from '../types';
import { XemTep } from './xem-tep';

function LichSu({ lichSu }: { lichSu: readonly LichSuKiemDuyet[] }) {
  if (!lichSu.length) return null;
  return (
    <section className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium">Lịch sử kiểm duyệt</h3>
      <ul className="flex flex-col gap-2">
        {lichSu.map((dong) => (
          <li key={dong.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <NhanBadge bo={QUYET_DINH} value={dong.quyet_dinh} />
            <span className="text-muted-foreground">
              {dong.nguoi_duyet_id ? 'Admin' : `AI, điểm ${hienDiem(dong.diem_toi_da)}`},{' '}
              {formatDateTime(dong.ngay_duyet)}
            </span>
            {dong.ghi_chu && <span className="w-full">{dong.ghi_chu}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ThongTinTep({ tep }: { tep: ChiTietKiemDuyet }) {
  return (
    <DescriptionList
      items={[
        {
          label: 'Người đăng',
          value: (
            <Link
              to={duongDanTaiKhoan(tep.nguoi_tai_len_id)}
              className="text-primary-dark hover:underline"
            >
              {tep.nguoi_tai_len_ten ?? 'Mở tài khoản'}
            </Link>
          ),
        },
        { label: 'Nơi dùng', value: tep.muc_dich && MUC_DICH.get(tep.muc_dich).label },
        {
          label: 'Trạng thái',
          value: <NhanBadge bo={TRANG_THAI_KIEM_DUYET} value={tep.trang_thai_kiem_duyet} />,
        },
      ]}
    />
  );
}

function ThaoTac({ tep, onXong }: { tep: ChiTietKiemDuyet; onXong(): void }) {
  const quyetDinh = useQuyetDinh();
  const hanhDongs = layHanhDong(tep.trang_thai_kiem_duyet);
  const [dangHoi, setDangHoi] = useState<(typeof hanhDongs)[number] | null>(null);

  const thucHien = async (hanhDong: (typeof hanhDongs)[number], ghiChu?: string) => {
    await quyetDinh.mutateAsync({
      fileId: tep.file_id,
      hanh_dong: hanhDong.hanhDong,
      ghi_chu: ghiChu,
    });
    toast.success(hanhDong.xong);
    onXong();
  };

  return (
    <>
      <FormAlert message={quyetDinh.error ? toApiError(quyetDinh.error).message : null} />
      <DialogFooter>
        {hanhDongs.map((hanhDong) => (
          <Button
            key={hanhDong.hanhDong}
            variant={hanhDong.canLyDo ? 'destructive' : 'default'}
            disabled={quyetDinh.isPending}
            onClick={() =>
              hanhDong.canLyDo
                ? setDangHoi(hanhDong)
                : void thucHien(hanhDong).catch(() => {
                    /* Câu lỗi hiện từ `quyetDinh.error`. */
                  })
            }
          >
            {hanhDong.nhan}
          </Button>
        ))}
      </DialogFooter>
      {dangHoi?.canLyDo && (
        <ReasonDialog
          title={dangHoi.canLyDo.tieuDe}
          description={dangHoi.canLyDo.moTa}
          confirmLabel={dangHoi.nhan}
          suggestions={LY_DO_TU_CHOI_GOI_Y}
          onClose={() => setDangHoi(null)}
          onConfirm={(lyDo) => thucHien(dangHoi, lyDo)}
        />
      )}
    </>
  );
}

type Props = { fileId: string; onClose(): void };

/** Xem một tệp và quyết định kiểm duyệt. Dùng ở hàng chờ, báo cáo, bài viết và chứng chỉ PT. */
export function ChiTietTepDialog({ fileId, onClose }: Props) {
  const { data: tep, error, refetch } = useChiTietTep(fileId);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Xem tệp</DialogTitle>
          <DialogDescription>
            {tep?.che_do_truy_cap === 'rieng_tu'
              ? 'Tệp riêng tư. Lần xem này đã được ghi vào nhật ký.'
              : 'Tệp công khai trên app.'}
          </DialogDescription>
        </DialogHeader>
        {!tep && error && <ErrorView error={error} onRetry={() => void refetch()} />}
        {!tep && !error && <LoadingView />}
        {tep && (
          <>
            <XemTep url={tep.preview_url} loaiMime={tep.loai_mime} moTa="Tệp cần kiểm duyệt" />
            {tep.khieu_nai_ly_do && (
              <div className="rounded-lg bg-warning/15 px-4 py-3 text-sm text-warning-strong">
                <p className="font-semibold">Người đăng khiếu nại</p>
                <p>{tep.khieu_nai_ly_do}</p>
              </div>
            )}
            <ThongTinTep tep={tep} />
            <LichSu lichSu={tep.lich_su_ket_qua} />
            <ThaoTac tep={tep} onXong={onClose} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
