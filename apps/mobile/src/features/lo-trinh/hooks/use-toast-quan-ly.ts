import { useEffect } from 'react';
import { useToast } from '@/shared/ui-kit';
import { useChuToastQuanLy, xoaToastQuanLy } from '../data/danh-gia-check-in-store';

/** Toast ở PT-03 khi quay về sau khi lưu bản sửa hoặc gửi đánh giá. Đặt phần tử trả về ở cuối màn. */
export function useToastQuanLy(loTrinhId: string | undefined) {
  const { toast, show } = useToast(4000);
  const chu = useChuToastQuanLy(loTrinhId);
  useEffect(() => {
    if (!chu) return;
    show(chu);
    xoaToastQuanLy();
  }, [chu, show]);
  return toast;
}
