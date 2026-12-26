import { FormField } from '@gymbase/web-shared/components';
import { Input } from '@gymbase/web-shared/ui';
import type { UseFormRegisterReturn } from 'react-hook-form';

type Props = { field: UseFormRegisterReturn; error?: string };

/** Ô nhập mã 6 số của ứng dụng xác thực. */
export function OMa({ field, error }: Props) {
  return (
    <FormField label="Mã 6 số trong ứng dụng" required error={error}>
      {(control) => (
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="max-w-40 text-lg tabular-nums tracking-widest"
          {...control}
          {...field}
        />
      )}
    </FormField>
  );
}

/** Ô nhập lại mật khẩu của chính Admin đang đăng nhập. */
export function OMatKhau({ field, error }: Props) {
  return (
    <FormField label="Mật khẩu của bạn" required error={error}>
      {(control) => (
        <Input
          type="password"
          autoComplete="current-password"
          className="max-w-sm"
          {...control}
          {...field}
        />
      )}
    </FormField>
  );
}
