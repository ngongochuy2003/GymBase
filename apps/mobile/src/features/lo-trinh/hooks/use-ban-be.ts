import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { banBeApi, thanhNguoiLoTrinh } from '../api/ban-be-api';

const TRE_TIM_KIEM_MS = 300;

/** Danh sách bạn tải dần theo trang; từ khóa chỉ gửi đi khi người dùng ngừng gõ một lúc. */
export function useBanBe(tuKhoa: string, bat: boolean) {
  const [tuKhoaGui, setTuKhoaGui] = useState('');
  useEffect(() => {
    const hen = setTimeout(() => setTuKhoaGui(tuKhoa.trim()), TRE_TIM_KIEM_MS);
    return () => clearTimeout(hen);
  }, [tuKhoa]);

  const query = useInfiniteQuery({
    queryKey: ['ban-be', tuKhoaGui],
    queryFn: ({ pageParam }) => banBeApi.get(pageParam, tuKhoaGui),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.total_page ? meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled: bat,
  });

  return {
    banBe: query.data?.pages.flatMap((trang) => trang.data.map(thanhNguoiLoTrinh)) ?? [],
    dangTim: tuKhoaGui !== '',
    isPending: query.isPending,
    isError: query.isError,
    thuLai: () => void query.refetch(),
    taiThem: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
  };
}
