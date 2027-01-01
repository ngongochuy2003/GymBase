import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { loTrinhApi, type GhiChiSoDto, type NhiemVuChiSoDto } from '../api/lo-trinh-api';
import { datThongBaoCheckIn } from '../data/check-in-store';

/**
 * Nhiệm vụ cân nặng hoặc ảnh cơ thể của hôm nay (HV-08). Không giữ cache sau khi đóng màn: form điền sẵn từ lần tải đầu
 * nên phải là bản mới. Trả `du` undefined khi nhiệm vụ không đúng `loai`.
 */
export function useNhiemVuChiSo(
  loTrinhId: string | undefined,
  nhiemVuId: string | undefined,
  loai: NhiemVuChiSoDto['loai'],
) {
  const query = useQuery({
    queryKey: ['lo-trinh', 'chi-so', loTrinhId, nhiemVuId],
    queryFn: () => loTrinhApi.nhiemVuChiSo(loTrinhId!, nhiemVuId!),
    enabled: Boolean(loTrinhId && nhiemVuId),
    gcTime: 0,
  });
  return {
    du: query.data?.loai === loai ? query.data : undefined,
    dangTai: query.isLoading,
    loi: query.data ? null : query.error,
    thuLai: () => void query.refetch(),
  };
}

export type YeuCauGhiChiSo = Omit<GhiChiSoDto, 'anh_tep_tin_id'> & {
  /** URL ảnh đã lưu hoặc đường dẫn ảnh mới trên máy. */
  anh: string | undefined;
  thongBao: string;
};

/** Tải ảnh mới lên (nếu có) rồi ghi số đo của hôm nay. */
export function useGhiChiSo(loTrinhId: string, du: NhiemVuChiSoDto) {
  const client = useQueryClient();
  // Đường dẫn ảnh trên form sang `file_id`: ảnh đã lưu và ảnh đã tải lên, để bấm lưu lại không tải trùng. URL của ảnh đã
  // lưu được ký mới mỗi lần tải lại, nên phải nhớ cả URL form đang giữ.
  const daTai = useRef(new Map<string, string>());
  useEffect(() => {
    const anh = du.hom_nay?.anh;
    if (anh) daTai.current.set(anh.url, anh.tep_tin_id);
  }, [du]);
  return useMutation({
    mutationFn: async ({ anh, thongBao: _, ...noiDung }: YeuCauGhiChiSo) => {
      let anhId = anh ? daTai.current.get(anh) : undefined;
      if (anh && !anhId) {
        anhId = (await uploadMultipartFile(anh, 'progress')).file_id;
        daTai.current.set(anh, anhId);
      }
      await loTrinhApi.ghiChiSo(loTrinhId, du.lich_nhiem_vu_id, {
        ...noiDung,
        anh_tep_tin_id: anhId,
      });
    },
    onSuccess: (_, { thongBao }) => datThongBaoCheckIn(thongBao),
    // Kể cả lỗi (khung đã đóng, lộ trình đã đóng) thì trạng thái trên server có thể đã khác.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['lo-trinh'] });
      // Số vừa ghi cũng là cân nặng ở hồ sơ.
      void client.invalidateQueries({ queryKey: ['ho-so-cong-khai'] });
    },
  });
}
