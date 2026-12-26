import { ErrorView, LoadingView, PageHeader } from '@gymbase/web-shared/components';
import { Button } from '@gymbase/web-shared/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { GoiFormDialog } from '../components/goi-form-dialog';
import { TaiKhoanDungGoiDialog } from '../components/tai-khoan-dung-goi-dialog';
import { TheGoi } from '../components/the-goi';
import { useGoiDichVu } from '../hooks/use-goi-dich-vu';
import type { GoiDichVu } from '../types';

type DialogState = { loai: 'tao' } | { loai: 'sua' | 'tai-khoan'; goi: GoiDichVu } | null;

export function GoiDichVuPage() {
  const { data: gois, error, isPending, refetch } = useGoiDichVu();
  const [dialog, setDialog] = useState<DialogState>(null);
  const close = () => setDialog(null);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gói dịch vụ"
        description="Hạn mức lộ trình của từng gói. Muốn đổi gói cho một người, mở tài khoản của họ."
        actions={
          <Button onClick={() => setDialog({ loai: 'tao' })}>
            <Plus aria-hidden />
            Tạo gói
          </Button>
        }
      />
      {isPending && <LoadingView />}
      {error && !gois && <ErrorView error={error} onRetry={() => void refetch()} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {gois?.map((goi) => (
          <TheGoi
            key={goi.id}
            goi={goi}
            onSua={() => setDialog({ loai: 'sua', goi })}
            onXemTaiKhoan={() => setDialog({ loai: 'tai-khoan', goi })}
          />
        ))}
      </div>
      {dialog?.loai === 'tao' && <GoiFormDialog onClose={close} />}
      {dialog?.loai === 'sua' && <GoiFormDialog goi={dialog.goi} onClose={close} />}
      {dialog?.loai === 'tai-khoan' && <TaiKhoanDungGoiDialog goi={dialog.goi} onClose={close} />}
    </div>
  );
}
