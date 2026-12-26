import { zodResolver } from '@hookform/resolvers/zod';
import { FormAlert, FormField } from '@gymbase/web-shared/components';
import { applyApiError } from '@gymbase/web-shared/lib';
import { Button, Input } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { maHaiLopSchema, type MaHaiLopValues } from '../schemas/login-schema';

type Props = {
  onSubmit(maHaiLop: string): Promise<unknown>;
  onBack(): void;
};

/** Bước hai của đăng nhập, chỉ hiện khi tài khoản bật đăng nhập hai lớp. */
export function MaHaiLopForm({ onSubmit, onBack }: Props) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<MaHaiLopValues>({
    resolver: zodResolver(maHaiLopSchema),
    defaultValues: { ma_hai_lop: '' },
  });

  const submit = handleSubmit(async ({ ma_hai_lop }) => {
    setFormError(null);
    try {
      await onSubmit(ma_hai_lop);
    } catch (error) {
      // Mã chỉ dùng được một lần: xóa ô để nhập mã mới.
      resetField('ma_hai_lop');
      setFormError(applyApiError(error, setError, ['ma_hai_lop']));
    }
  });

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Nhập mã xác thực</h1>
        <p className="text-sm text-muted-foreground">
          Mở ứng dụng xác thực trên điện thoại và nhập mã 6 số của GymBase.
        </p>
      </div>
      <FormAlert message={formError} />
      <FormField label="Mã xác thực" error={errors.ma_hai_lop?.message}>
        {(control) => (
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            className="text-lg tabular-nums tracking-widest"
            {...control}
            {...register('ma_hai_lop')}
          />
        )}
      </FormField>
      <Button type="submit" loading={isSubmitting}>
        Xác nhận
      </Button>
      <Button variant="ghost" disabled={isSubmitting} onClick={onBack}>
        Quay lại
      </Button>
    </form>
  );
}
