import { useQuery } from '@tanstack/react-query';
import { TONG_QUAN_KEY } from '@/core/query-client';
import { layViecCho } from '../api/viec-cho-api';

const REFRESH_MS = 60_000;

/** Số việc đang chờ, tự tải lại mỗi phút và ngay sau mỗi thao tác của Admin. */
export const useViecCho = () =>
  useQuery({
    queryKey: [TONG_QUAN_KEY, 'viec-cho'],
    queryFn: ({ signal }) => layViecCho(signal),
    refetchInterval: REFRESH_MS,
  });
