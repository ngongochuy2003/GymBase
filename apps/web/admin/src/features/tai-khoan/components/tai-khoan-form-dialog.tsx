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
  Select,
} from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { VAI_TRO_OPTIONS } from '../config/vai-tro';
import { taiKhoanHooks } from '../hooks/use-tai-khoan';
import {
  suaTaiKhoanSchema,
  TAI_KHOAN_FORM_FIELDS,
  taoTaiKhoanSchema,
  toCreateInput,
  toFormValues,
  toUpdateInput,
  type TaiKhoanFormValues,
} from '../schemas/tai-khoan-schema';
import type { TaiKhoan } from '../types';

type Props = {
  /** Có giá trị là sửa tài khoản đó; không có là tạo mới. */
  taiKhoan?: TaiKhoan;
  onClose(): void;
};

/** Form tạo và sửa tài khoản. Gắn vào cây khi mở, gỡ khi đóng, nên mỗi lần mở là một form mới. */
export function TaiKhoanFormDialog({ taiKhoan, onClose }: Props) {
  const isEdit = Boolean(taiKhoan);
  const create = taiKhoanHooks.useCreate();
  const update = taiKhoanHooks.useUpdate();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaiKhoanFormValues>({
    resolver: zodResolver(isEdit ? suaTaiKhoanSchema : taoTaiKhoanSchema),
    defaultValues: toFormValues(taiKhoan),
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (taiKhoan) await update.mutateAsync({ id: taiKhoan.id, input: toUpdateInput(values) });
      else await create.mutateAsync(toCreateInput(values));
      toast.success(taiKhoan ? 'Đã lưu tài khoản.' : 'Đã tạo tài khoản.');
      onClose();
    } catch (error) {
      setFormError(applyApiError(error, setError, TAI_KHOAN_FORM_FIELDS));
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Sửa tài khoản' : 'Tạo tài khoản'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Đổi vai trò có hiệu lực ở lần làm mới phiên kế tiếp của người đó.'
              : 'Người dùng đăng nhập bằng email và mật khẩu bạn đặt ở đây.'}
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormAlert message={formError} />
          <FormField label="Họ tên" required error={errors.ho_ten?.message}>
            {(control) => <Input autoComplete="off" {...control} {...register('ho_ten')} />}
          </FormField>
          <FormField label="Email" required error={errors.email?.message}>
            {(control) => (
              <Input type="email" autoComplete="off" {...control} {...register('email')} />
            )}
          </FormField>
          <FormField label="Số điện thoại" error={errors.so_dien_thoai?.message}>
            {(control) => (
              <Input type="tel" autoComplete="off" {...control} {...register('so_dien_thoai')} />
            )}
          </FormField>
          <FormField label="Vai trò" required error={errors.vai_tro?.message}>
            {(control) => (
              <Select options={VAI_TRO_OPTIONS} {...control} {...register('vai_tro')} />
            )}
          </FormField>
          {isEdit ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                {...register('dang_hoat_dong')}
              />
              Đang hoạt động (bỏ chọn để khóa tài khoản)
            </label>
          ) : (
            <FormField label="Mật khẩu" required error={errors.mat_khau?.message}>
              {(control) => (
                <Input
                  type="password"
                  autoComplete="new-password"
                  {...control}
                  {...register('mat_khau')}
                />
              )}
            </FormField>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={isSubmitting} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? 'Lưu' : 'Tạo tài khoản'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
