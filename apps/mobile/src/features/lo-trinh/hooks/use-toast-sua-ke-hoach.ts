import { useEffect } from 'react';
import { useToast } from '@/shared/ui-kit';
import { useChuToastSuaKeHoach, xoaToastSuaKeHoach } from '../data/danh-gia-check-in-store';

/** Toast "kế hoạch áp dụng từ ngày mai" khi quay về PT-03 sau khi lưu bản sửa. Đặt phần tử trả về ở cuối màn. */
export function useToastSuaKeHoach(loTrinhId: string | undefined) {
  const { toast, show } = useToast(4000);
  const chu = useChuToastSuaKeHoach(loTrinhId);
  useEffect(() => {
    if (!chu) return;
    show(chu);
    xoaToastSuaKeHoach();
  }, [chu, show]);
  return toast;
}
