import { FormAlert, FormField } from '@gymbase/web-shared/components';
import { toApiError } from '@gymbase/web-shared/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
} from '@gymbase/web-shared/ui';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useGanGoi, useGoiDichVu } from '../hooks/use-goi-dich-vu';

type Props = { taiKhoan: { id: string; ten: string }; onClose(): void };

/** Đổi gói cho một tài khoản. Gói mặc định không có hạn: chọn nó là dừng gói đang dùng. */
export function GanGoiDialog({ taiKhoan, onClose }: Props) {
  const { data: gois = [], error: loiTaiGoi } = useGoiDichVu();
  const gan = useGanGoi();
  const [goiId, setGoiId] = useState('');
  const [denNgay, setDenNgay] = useState('');
  const goi = gois.find((item) => item.id === goiId);
  const loi = gan.error ?? loiTaiGoi;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!goi) return;
    await gan
      .mutateAsync(
        { goiId, taiKhoanId: taiKhoan.id, denNgay: goi.mac_dinh || !denNgay ? null : denNgay },
        {
          onSuccess: () => {
            toast.success(`Đã chuyển ${taiKhoan.ten} sang ${goi.ten}.`);
            onClose();
          },
        },
      )
      .catch(() => {
        /* Câu lỗi hiện từ `gan.error`. */
      });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !gan.isPending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Đổi gói của {taiKhoan.ten}</DialogTitle>
          <DialogDescription>
            Gói đang dùng kết thúc ngay và được thay bằng gói bạn chọn. Hệ thống không thu tiền.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <FormAlert message={loi ? toApiError(loi).message : null} />
          <FormField label="Gói" required>
            {(control) => (
              <Select
                required
                placeholder="Chọn gói"
                options={gois.map(({ id, ten }) => ({ value: id, label: ten }))}
                value={goiId}
                onChange={(event) => setGoiId(event.target.value)}
                {...control}
              />
            )}
          </FormField>
          {goi && !goi.mac_dinh && (
            <FormField label="Dùng đến hết ngày" hint="Để trống là không hạn.">
              {(control) => (
                <Input
                  type="date"
                  value={denNgay}
                  onChange={(event) => setDenNgay(event.target.value)}
                  {...control}
                />
              )}
            </FormField>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={gan.isPending} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={!goi} loading={gan.isPending}>
              Đổi gói
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
