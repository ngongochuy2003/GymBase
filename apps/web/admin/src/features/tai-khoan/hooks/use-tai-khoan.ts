import { createCrudHooks } from '@gymbase/web-shared/hooks';
import { useMutation } from '@tanstack/react-query';
import { taiKhoanApi } from '../api/tai-khoan-api';

export const taiKhoanHooks = createCrudHooks('tai-khoan', taiKhoanApi);

export const useDatLaiMatKhau = () =>
  useMutation({
    mutationFn: ({ id, matKhauMoi }: { id: string; matKhauMoi: string }) =>
      taiKhoanApi.datLaiMatKhau(id, matKhauMoi),
  });
