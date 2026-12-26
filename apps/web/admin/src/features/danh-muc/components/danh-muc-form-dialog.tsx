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
  Textarea,
} from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { LOAI_DANH_MUC } from '@/core/nhan-chung';
import { danhMucHooks } from '../hooks/use-danh-muc';
import {
  DANH_MUC_FORM_FIELDS,
  suaDanhMucSchema,
  themDanhMucSchema,
  toCreateInput,
  toFormValues,
  toUpdateInput,
  type DanhMucFormValues,
} from '../schemas/danh-muc-schema';
import type { DanhMuc } from '../types';

type Props = {
  loai: string;
  /** Thêm vào dưới mục này, ví dụ phường của một tỉnh; bỏ trống là mục cấp cao nhất. */
  capTrenId?: string;
  /** Có giá trị là sửa mục đó; không có là thêm mới. */
  danhMuc?: DanhMuc;
  onClose(): void;
};

export function DanhMucFormDialog({ loai, capTrenId, danhMuc, onClose }: Props) {
  const them = danhMucHooks.useCreate();
  const sua = danhMucHooks.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DanhMucFormValues>({
    resolver: zodResolver(danhMuc ? suaDanhMucSchema : themDanhMucSchema),
    defaultValues: toFormValues(danhMuc),
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const { ten, mo_ta } = values;
    try {
      if (danhMuc) {
        const input = toUpdateInput(danhMuc, { ten, mo_ta: mo_ta || null });
        await sua.mutateAsync({ id: danhMuc.id, input });
      } else await them.mutateAsync(toCreateInput(loai, capTrenId ?? null, values));
      toast.success(danhMuc ? 'Đã lưu danh mục.' : 'Đã thêm danh mục.');
      onClose();
    } catch (error) {
      setFormError(applyApiError(error, setError, DANH_MUC_FORM_FIELDS));
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{danhMuc ? `Sửa ${danhMuc.ten}` : 'Thêm danh mục'}</DialogTitle>
          <DialogDescription>
            {LOAI_DANH_MUC.get(loai).label}. Tên hiện trên app cho người dùng chọn.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormAlert message={formError} />
          {!danhMuc && (
            <FormField
              label="Mã"
              required
              hint="Ví dụ tang_co. Không đổi được sau khi tạo."
              error={errors.ma?.message}
            >
              {(control) => <Input autoComplete="off" {...control} {...register('ma')} />}
            </FormField>
          )}
          <FormField label="Tên" required error={errors.ten?.message}>
            {(control) => <Input autoComplete="off" {...control} {...register('ten')} />}
          </FormField>
          <FormField label="Mô tả" error={errors.mo_ta?.message}>
            {(control) => <Textarea rows={3} {...control} {...register('mo_ta')} />}
          </FormField>
          <DialogFooter>
            <Button variant="outline" disabled={isSubmitting} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {danhMuc ? 'Lưu' : 'Thêm'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
