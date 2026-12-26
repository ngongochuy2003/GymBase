import { zodResolver } from '@hookform/resolvers/zod';
import { FormAlert, FormField } from '@gymbase/web-shared/components';
import { applyApiError } from '@gymbase/web-shared/lib';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useSuaGoi, useThemGoi } from '../hooks/use-goi-dich-vu';
import {
  suaGoiSchema,
  themGoiSchema,
  toFormValues,
  toInput,
  type GoiFormValues,
} from '../schemas/goi-dich-vu-schema';
import type { GoiDichVu } from '../types';

const HAN_MUC_FIELDS = [
  { name: 'so_lo_trinh_pt_toi_da', label: 'Số lộ trình PT được quản lý cùng lúc' },
  { name: 'so_lo_trinh_tu_tao_toi_da', label: 'Số lộ trình học viên tự tạo cùng lúc' },
  { name: 'so_tuan_tu_tao_toi_da', label: 'Số tuần tối đa của lộ trình tự tạo' },
] as const;

const FIELDS = ['ma', 'ten', ...HAN_MUC_FIELDS.map(({ name }) => name)] as const;

type Props = {
  /** Có giá trị là sửa gói đó; không có là tạo mới. */
  goi?: GoiDichVu;
  onClose(): void;
};

export function GoiFormDialog({ goi, onClose }: Props) {
  const them = useThemGoi();
  const sua = useSuaGoi();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<GoiFormValues>({
    resolver: zodResolver(goi ? suaGoiSchema : themGoiSchema),
    defaultValues: toFormValues(goi),
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (goi) await sua.mutateAsync({ id: goi.id, input: toInput(values) });
      else await them.mutateAsync({ ma: values.ma, ...toInput(values) });
      toast.success(goi ? 'Đã lưu gói.' : 'Đã tạo gói.');
      onClose();
    } catch (error) {
      setFormError(applyApiError(error, setError, FIELDS));
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{goi ? `Sửa ${goi.ten}` : 'Tạo gói dịch vụ'}</DialogTitle>
          <DialogDescription>
            Hạn mức mới áp dụng cho lộ trình tạo sau này; lộ trình đang chạy không bị ảnh hưởng.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormAlert message={formError} />
          {!goi && (
            <FormField
              label="Mã gói"
              required
              hint="Ví dụ premium. Không đổi được sau khi tạo."
              error={errors.ma?.message}
            >
              {(control) => <Input autoComplete="off" {...control} {...register('ma')} />}
            </FormField>
          )}
          <FormField label="Tên gói" required error={errors.ten?.message}>
            {(control) => <Input autoComplete="off" {...control} {...register('ten')} />}
          </FormField>
          {HAN_MUC_FIELDS.map(({ name, label }) => (
            <FormField
              key={name}
              label={label}
              hint="Để trống là không giới hạn."
              error={errors[name]?.message}
            >
              {(control) => (
                <Input inputMode="numeric" autoComplete="off" {...control} {...register(name)} />
              )}
            </FormField>
          ))}
          <DialogFooter>
            <Button variant="outline" disabled={isSubmitting} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {goi ? 'Lưu' : 'Tạo gói'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
