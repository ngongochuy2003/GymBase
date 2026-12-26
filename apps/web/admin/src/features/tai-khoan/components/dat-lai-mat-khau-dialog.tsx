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
import { useDatLaiMatKhau } from '../hooks/use-tai-khoan';
import { datLaiMatKhauSchema, type DatLaiMatKhauValues } from '../schemas/tai-khoan-schema';
import type { TaiKhoan } from '../types';

const FIELDS = ['mat_khau_moi'] as const;

type Props = { taiKhoan: TaiKhoan; onClose(): void };

export function DatLaiMatKhauDialog({ taiKhoan, onClose }: Props) {
  const datLai = useDatLaiMatKhau();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DatLaiMatKhauValues>({
    resolver: zodResolver(datLaiMatKhauSchema),
    defaultValues: { mat_khau_moi: '' },
  });

  const submit = handleSubmit(async ({ mat_khau_moi }) => {
    setFormError(null);
    try {
      await datLai.mutateAsync({ id: taiKhoan.id, matKhauMoi: mat_khau_moi });
      toast.success('Đã đặt lại mật khẩu.');
      onClose();
    } catch (error) {
      setFormError(applyApiError(error, setError, FIELDS));
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Đặt lại mật khẩu</DialogTitle>
          <DialogDescription>
            Đặt mật khẩu mới cho {taiKhoan.ho_ten}. Người này sẽ bị đăng xuất khỏi mọi thiết bị.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormAlert message={formError} />
          <FormField label="Mật khẩu mới" required error={errors.mat_khau_moi?.message}>
            {(control) => (
              <Input
                type="password"
                autoComplete="new-password"
                autoFocus
                {...control}
                {...register('mat_khau_moi')}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button variant="outline" disabled={isSubmitting} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Đặt lại mật khẩu
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
