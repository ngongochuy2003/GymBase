import { zodResolver } from '@hookform/resolvers/zod';
import { FormAlert } from '@gymbase/web-shared/components';
import { applyApiError } from '@gymbase/web-shared/lib';
import { Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { haiLopApi } from '../api/hai-lop-api';
import { tatHaiLopSchema, type TatHaiLopValues } from '../schemas/hai-lop-schema';
import { OMa, OMatKhau } from './o-ma';

const FIELDS = ['mat_khau', 'ma'] as const;

export function TatHaiLop({ onXong }: { onXong(): Promise<void> }) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TatHaiLopValues>({
    resolver: zodResolver(tatHaiLopSchema),
    defaultValues: { mat_khau: '', ma: '' },
  });
  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await haiLopApi.tat(values);
      toast.success('Đã tắt đăng nhập hai lớp.');
      await onXong();
    } catch (error) {
      setFormError(applyApiError(error, setError, FIELDS));
    }
  });
  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <p className="text-sm">
        Tắt đi thì chỉ cần mật khẩu là vào được trang quản trị. Nhập cả hai mục để xác nhận.
      </p>
      <FormAlert message={formError} />
      <OMatKhau field={register('mat_khau')} error={errors.mat_khau?.message} />
      <OMa field={register('ma')} error={errors.ma?.message} />
      <Button type="submit" variant="destructive" className="w-fit" loading={isSubmitting}>
        Tắt đăng nhập hai lớp
      </Button>
    </form>
  );
}
