import { zodResolver } from '@hookform/resolvers/zod';
import { ConfirmDialog, FormAlert, FormField } from '@gymbase/web-shared/components';
import { applyApiError } from '@gymbase/web-shared/lib';
import { Button, Card, Input, Select, Textarea } from '@gymbase/web-shared/ui';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { NHOM_NHAN } from '@/core/nhan-chung';
import { useGuiThongBao } from '../hooks/use-thong-bao';
import {
  NOI_DUNG_TOI_DA,
  THONG_BAO_FIELDS,
  thongBaoSchema,
  TIEU_DE_TOI_DA,
  type ThongBaoValues,
} from '../schemas/thong-bao-schema';

const TRONG: ThongBaoValues = { tieu_de: '', noi_dung: '', nhom_nhan: '' };

/** Soạn và gửi thông báo hàng loạt. Không thu hồi được nên luôn hỏi lại trước khi gửi. */
export function SoanThongBao() {
  const gui = useGuiThongBao();
  const [formError, setFormError] = useState<string | null>(null);
  const [choGui, setChoGui] = useState<ThongBaoValues | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<ThongBaoValues>({ resolver: zodResolver(thongBaoSchema), defaultValues: TRONG });

  const xacNhan = async (values: ThongBaoValues) => {
    setFormError(null);
    try {
      await gui.mutateAsync(values);
      toast.success('Đang gửi thông báo.');
      reset(TRONG);
    } catch (error) {
      // Lỗi hiện ở form phía dưới hộp xác nhận, nơi sửa được nội dung.
      setFormError(applyApiError(error, setError, THONG_BAO_FIELDS));
    }
  };

  return (
    <Card className="p-5">
      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => setChoGui(values))}
        noValidate
      >
        <h2 className="font-semibold">Soạn thông báo</h2>
        <FormAlert message={formError} />
        <FormField label="Người nhận" required error={errors.nhom_nhan?.message}>
          {(control) => (
            <Select
              placeholder="Chọn người nhận"
              options={NHOM_NHAN.options}
              {...control}
              {...register('nhom_nhan')}
            />
          )}
        </FormField>
        <FormField label="Tiêu đề" required error={errors.tieu_de?.message}>
          {(control) => <Input maxLength={TIEU_DE_TOI_DA} {...control} {...register('tieu_de')} />}
        </FormField>
        <FormField
          label="Nội dung"
          required
          hint={`Tối đa ${NOI_DUNG_TOI_DA} ký tự. Điện thoại chỉ hiện vài dòng đầu.`}
          error={errors.noi_dung?.message}
        >
          {(control) => (
            <Textarea rows={5} maxLength={NOI_DUNG_TOI_DA} {...control} {...register('noi_dung')} />
          )}
        </FormField>
        <Button type="submit" className="w-fit">
          <Send aria-hidden />
          Gửi thông báo
        </Button>
      </form>
      {choGui && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setChoGui(null)}
          title={`Gửi tới: ${NHOM_NHAN.get(choGui.nhom_nhan).label}`}
          description={
            <>
              <strong className="block text-foreground">{choGui.tieu_de}</strong>
              <span className="block whitespace-pre-wrap">{choGui.noi_dung}</span>
              <span className="mt-3 block">Gửi rồi không thu hồi được.</span>
            </>
          }
          confirmLabel="Gửi"
          onConfirm={() => xacNhan(choGui)}
        />
      )}
    </Card>
  );
}
