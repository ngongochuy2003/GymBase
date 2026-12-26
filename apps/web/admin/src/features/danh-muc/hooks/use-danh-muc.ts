import { createCrudHooks } from '@gymbase/web-shared/hooks';
import { useQuery } from '@tanstack/react-query';
import { danhMucApi } from '../api/danh-muc-api';

export const danhMucHooks = createCrudHooks('danh-muc', danhMucApi);

export const useLoaiDanhMuc = () =>
  useQuery({
    queryKey: [...danhMucHooks.keys.all, 'loai'],
    queryFn: ({ signal }) => danhMucApi.layLoai(signal),
  });
