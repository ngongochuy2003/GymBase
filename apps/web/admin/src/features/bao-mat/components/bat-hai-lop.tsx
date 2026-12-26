import { zodResolver } from '@hookform/resolvers/zod';
import { FormAlert } from '@gymbase/web-shared/components';
import { applyApiError } from '@gymbase/web-shared/lib';
import { Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { haiLopApi, type KhoaHaiLop } from '../api/hai-lop-api';
import {
  maSchema,
  matKhauSchema,
  type MatKhauValues,
  type MaValues,
} from '../schemas/hai-lop-schema';
import { MaQr } from './ma-qr';
import { OMa, OMatKhau } from './o-ma';

/** Bước 1: xác nhận đúng chủ tài khoản rồi mới cấp khóa. */
function BuocMatKhau({ onXong }: { onXong(khoa: KhoaHaiLop): void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<MatKhauValues>({
    resolver: zodResolver(matKhauSchema),
    defaultValues: { mat_khau: '' },
  });
  const submit = handleSubmit(async ({ mat_khau }) => {
    setFormError(null);
    try {
      onXong(await haiLopApi.khoiTao(mat_khau));
    } catch (error) {
      setFormError(applyApiError(error, setError, ['mat_khau']));
    }
  });
  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <FormAlert message={formError} />
      <OMatKhau field={register('mat_khau')} error={errors.mat_khau?.message} />
      <Button type="submit" className="w-fit" loading={isSubmitting}>
        Bắt đầu
      </Button>
    </form>
  );
}

/** Nhóm bốn ký tự cho dễ gõ khi không quét được mã QR. */
const tachNhom = (khoa: string) => khoa.replace(/(.{4})(?=.)/g, '$1 ');

/** Bước 2: thêm khóa vào ứng dụng rồi nhập một mã để chứng minh đã thêm đúng. */
function BuocQuetMa({ khoa, onXong }: { khoa: KhoaHaiLop; onXong(): Promise<void> }) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<MaValues>({ resolver: zodResolver(maSchema), defaultValues: { ma: '' } });
  const submit = handleSubmit(async ({ ma }) => {
    setFormError(null);
    try {
      await haiLopApi.bat(ma);
      toast.success('Đã bật đăng nhập hai lớp.');
      await onXong();
    } catch (error) {
      setFormError(applyApiError(error, setError, ['ma']));
    }
  });
  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <p className="text-sm">
        Mở ứng dụng xác thực (Google Authenticator, Microsoft Authenticator…), chọn thêm tài khoản
        và quét mã này.
      </p>
      <MaQr noiDung={khoa.uri} />
      <p className="text-sm text-muted-foreground">
        Không quét được thì nhập khóa này:
        <code className="mt-1 block break-all font-sans font-medium tracking-wide text-foreground">
          {tachNhom(khoa.khoa)}
        </code>
      </p>
      <FormAlert message={formError} />
      <OMa field={register('ma')} error={errors.ma?.message} />
      <Button type="submit" className="w-fit" loading={isSubmitting}>
        Bật đăng nhập hai lớp
      </Button>
    </form>
  );
}

export function BatHaiLop({ onXong }: { onXong(): Promise<void> }) {
  const [khoa, setKhoa] = useState<KhoaHaiLop | null>(null);
  return khoa ? <BuocQuetMa khoa={khoa} onXong={onXong} /> : <BuocMatKhau onXong={setKhoa} />;
}
