import { zodResolver } from '@hookform/resolvers/zod';
import { useSession } from '@gymbase/web-shared/auth';
import { FormAlert, FormField } from '@gymbase/web-shared/components';
import { applyApiError } from '@gymbase/web-shared/lib';
import { Button, Input } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { loginSchema, type LoginValues } from '../schemas/login-schema';

const FIELDS = ['email', 'mat_khau'] as const;

/** Đăng nhập app quản trị. Thành công thì `GuestOnly` tự chuyển sang màn chính. */
export function LoginPage() {
  const { signIn } = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', mat_khau: '' },
  });

  const submit = handleSubmit(async ({ email, mat_khau }) => {
    setFormError(null);
    try {
      await signIn(email, mat_khau);
    } catch (error) {
      setFormError(applyApiError(error, setError, FIELDS));
    }
  });

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Đăng nhập quản trị</h1>
        <p className="text-sm text-muted-foreground">Dành cho quản trị viên GymBase.</p>
      </div>
      <FormAlert message={formError} />
      <FormField label="Email" error={errors.email?.message}>
        {(control) => (
          <Input
            type="email"
            autoComplete="username"
            autoFocus
            {...control}
            {...register('email')}
          />
        )}
      </FormField>
      <FormField label="Mật khẩu" error={errors.mat_khau?.message}>
        {(control) => (
          <Input
            type="password"
            autoComplete="current-password"
            {...control}
            {...register('mat_khau')}
          />
        )}
      </FormField>
      <Button type="submit" loading={isSubmitting}>
        Đăng nhập
      </Button>
    </form>
  );
}
