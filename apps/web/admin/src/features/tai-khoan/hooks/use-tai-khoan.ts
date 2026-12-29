import { createCrudHooks, useActionMutation } from '@gymbase/web-shared/hooks';
import { useQuery } from '@tanstack/react-query';
import { taiKhoanApi } from '../api/tai-khoan-api';

const RESOURCE = 'tai-khoan';

export const taiKhoanHooks = createCrudHooks(RESOURCE, taiKhoanApi);

export const useTaiKhoan = (id: string) =>
  useQuery({
    queryKey: [RESOURCE, 'chi-tiet', id],
    queryFn: ({ signal }) => taiKhoanApi.get(id, signal),
  });

export const useHoSoTaiKhoan = (id: string) =>
  useQuery({
    queryKey: [RESOURCE, 'ho-so', id],
    queryFn: ({ signal }) => taiKhoanApi.layHoSo(id, signal),
  });

export const usePhien = (id: string) =>
  useQuery({
    queryKey: [RESOURCE, 'phien', id],
    queryFn: ({ signal }) => taiKhoanApi.layPhien(id, signal),
  });

export const useDatLaiMatKhau = () =>
  useActionMutation(
    ({ id, matKhauMoi }: { id: string; matKhauMoi: string }) =>
      taiKhoanApi.datLaiMatKhau(id, matKhauMoi),
    [RESOURCE],
  );

export const useKhoaTaiKhoan = () =>
  useActionMutation(
    ({ id, lyDo }: { id: string; lyDo: string }) => taiKhoanApi.khoa(id, lyDo),
    [RESOURCE],
  );

export const useMoKhoaTaiKhoan = () => useActionMutation(taiKhoanApi.moKhoa, [RESOURCE]);

export const useXoaTaiKhoan = () => useActionMutation(taiKhoanApi.xoa, [RESOURCE]);

export const useThuHoiPhien = () =>
  useActionMutation(
    ({ id, phienId }: { id: string; phienId: string }) => taiKhoanApi.thuHoiPhien(id, phienId),
    [RESOURCE],
  );

export const useThuHoiMoiPhien = () => useActionMutation(taiKhoanApi.thuHoiMoiPhien, [RESOURCE]);

export const useTatHaiLop = () => useActionMutation(taiKhoanApi.tatHaiLop, [RESOURCE]);
