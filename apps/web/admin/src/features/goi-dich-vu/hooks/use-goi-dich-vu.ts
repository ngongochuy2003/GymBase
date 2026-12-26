import type { ListParams } from '@gymbase/web-shared/api';
import { useActionMutation } from '@gymbase/web-shared/hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { goiDichVuApi } from '../api/goi-dich-vu-api';
import type { GoiDichVuInput } from '../types';

const RESOURCE = 'goi-dich-vu';
/** Hồ sơ tài khoản có hiện gói đang dùng, nên gán gói phải tải lại cả hai. */
const TAI_KHOAN_RESOURCE = 'tai-khoan';

export const useGoiDichVu = () =>
  useQuery({
    queryKey: [RESOURCE, 'danh-sach'],
    queryFn: ({ signal }) => goiDichVuApi.layDanhSach(signal),
  });

export const useTaiKhoanDungGoi = (goiId: string, params: ListParams) =>
  useQuery({
    queryKey: [RESOURCE, 'tai-khoan', goiId, params],
    queryFn: ({ signal }) => goiDichVuApi.layTaiKhoan(goiId, params, signal),
    placeholderData: keepPreviousData,
  });

export const useThemGoi = () => useActionMutation(goiDichVuApi.them, [RESOURCE]);

export const useSuaGoi = () =>
  useActionMutation(
    ({ id, input }: { id: string; input: GoiDichVuInput }) => goiDichVuApi.sua(id, input),
    [RESOURCE],
  );

type GanGoiInput = { goiId: string; taiKhoanId: string; denNgay: string | null };

export const useGanGoi = () =>
  useActionMutation(
    ({ goiId, taiKhoanId, denNgay }: GanGoiInput) => goiDichVuApi.gan(goiId, taiKhoanId, denNgay),
    [RESOURCE, TAI_KHOAN_RESOURCE],
  );
