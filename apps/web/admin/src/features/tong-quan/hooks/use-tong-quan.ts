import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { TONG_QUAN_KEY } from '@/core/query-client';
import { layTongQuan } from '../api/tong-quan-api';

export const useTongQuan = (soNgay: number) =>
  useQuery({
    queryKey: [TONG_QUAN_KEY, soNgay],
    queryFn: ({ signal }) => layTongQuan(soNgay, signal),
    placeholderData: keepPreviousData,
  });
