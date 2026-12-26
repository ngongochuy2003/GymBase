import { ConfirmDialog, ReasonDialog } from '@gymbase/web-shared/components';
import { toast } from 'sonner';
import { LY_DO_AN_GOI_Y } from '../config/nhan-bai-viet';
import {
  useAnBaiViet,
  useAnBinhLuan,
  useHienBaiViet,
  useHienBinhLuan,
} from '../hooks/use-bai-viet';

type Props = {
  /** Tên loại nội dung viết thường: "bài viết" hoặc "bình luận". */
  loai: string;
  dangHien: boolean;
  onAn(lyDo: string): Promise<unknown>;
  onHien(): Promise<unknown>;
  onClose(): void;
};

/** Đang hiện thì hỏi lý do để ẩn, đang ẩn thì xác nhận cho hiện lại. */
function AnHienDialog({ loai, dangHien, onAn, onHien, onClose }: Props) {
  if (dangHien) {
    return (
      <ReasonDialog
        title={`Ẩn ${loai}`}
        description="Mọi người trên app không thấy nữa. Tác giả không tự hiện lại được."
        confirmLabel={`Ẩn ${loai}`}
        suggestions={LY_DO_AN_GOI_Y}
        onClose={onClose}
        onConfirm={async (lyDo) => {
          await onAn(lyDo);
          toast.success(`Đã ẩn ${loai}.`);
        }}
      />
    );
  }
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Hiện lại ${loai}`}
      description={`Mọi người trên app thấy lại ${loai} này như trước khi ẩn.`}
      confirmLabel="Hiện lại"
      onConfirm={async () => {
        await onHien();
        toast.success(`Đã hiện lại ${loai}.`);
      }}
    />
  );
}

type NoiDungProps = { id: string; dangHien: boolean; onClose(): void };

export function AnHienBaiViet({ id, dangHien, onClose }: NoiDungProps) {
  const an = useAnBaiViet();
  const hien = useHienBaiViet();
  return (
    <AnHienDialog
      loai="bài viết"
      dangHien={dangHien}
      onAn={(lyDo) => an.mutateAsync({ id, lyDo })}
      onHien={() => hien.mutateAsync(id)}
      onClose={onClose}
    />
  );
}

export function AnHienBinhLuan({ id, dangHien, onClose }: NoiDungProps) {
  const an = useAnBinhLuan();
  const hien = useHienBinhLuan();
  return (
    <AnHienDialog
      loai="bình luận"
      dangHien={dangHien}
      onAn={(lyDo) => an.mutateAsync({ id, lyDo })}
      onHien={() => hien.mutateAsync(id)}
      onClose={onClose}
    />
  );
}
