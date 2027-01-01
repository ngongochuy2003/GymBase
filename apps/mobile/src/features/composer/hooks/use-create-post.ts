import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toApiError } from '@/core/api/api-error';
import { useOptionalSession } from '@/core/auth/session';
import { UploadError } from '@/shared/file';
import { baoToast } from '@/shared/ui-kit';
import { composerRepository, type ComposerRepository } from '../api/composer-api';
import { nhapBaiViet } from '../state/nhap-bai-viet';
import type { ComposerPayload } from '../types';

export interface CreatePostInput {
  payload: ComposerPayload;
}

const cauLoiDangBai = (error: unknown) =>
  error instanceof UploadError ? error.message : toApiError(error).message;

/**
 * Báo kết quả bằng `baoToast` ngay ở đây để vẫn hiện khi người dùng đã rời màn đăng bài. Rời màn rồi mới lỗi thì cất bài
 * vào `nhapBaiViet`; còn ở màn thì nội dung vẫn nằm trong form.
 */
export function useCreatePostMutation(repository: ComposerRepository = composerRepository) {
  const queryClient = useQueryClient();
  const taiKhoanId = useOptionalSession()?.user?.id ?? '';
  const conMo = useRef(true);
  useEffect(() => {
    conMo.current = true;
    return () => {
      conMo.current = false;
    };
  }, []);

  return useMutation({
    mutationFn: ({ payload }: CreatePostInput) => repository.createPost(payload),
    onSuccess: () => {
      baoToast('Đăng bài thành công!');
      void queryClient.invalidateQueries({ queryKey: ['feed', 'posts'] });
      // Trang cá nhân cũng liệt kê bài và số bài.
      void queryClient.invalidateQueries({ queryKey: ['bai-viet-ho-so'] });
      void queryClient.invalidateQueries({ queryKey: ['ho-so-cong-khai'] });
    },
    onError: (error, { payload }) => {
      const cau = cauLoiDangBai(error);
      if (conMo.current) {
        baoToast(cau);
        return;
      }
      nhapBaiViet.giu(taiKhoanId, payload);
      baoToast(`${cau} Nội dung được giữ lại ở màn Đăng bài.`);
    },
  });
}
