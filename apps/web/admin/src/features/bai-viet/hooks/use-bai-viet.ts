import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { useActionMutation, usePageQuery } from '@gymbase/web-shared/hooks';
import { baiVietApi, binhLuanApi } from '../api/bai-viet-api';

const BAI_VIET = 'bai-viet';
const BINH_LUAN = 'binh-luan';
/** Ẩn bình luận đổi số bình luận của bài; ẩn nội dung đổi cách báo cáo hiện ra. */
const LIEN_QUAN = [BAI_VIET, BINH_LUAN, 'bao-cao'];

export const useBaiViet = (params: ListParams, query: QueryValues) =>
  usePageQuery(BAI_VIET, baiVietApi.layDanhSach, params, query);

export const useBinhLuan = (params: ListParams, query: QueryValues) =>
  usePageQuery(BINH_LUAN, binhLuanApi.layDanhSach, params, query);

export const useAnBaiViet = () => useActionMutation(baiVietApi.an, LIEN_QUAN);
export const useHienBaiViet = () => useActionMutation(baiVietApi.hien, LIEN_QUAN);
export const useAnBinhLuan = () => useActionMutation(binhLuanApi.an, LIEN_QUAN);
export const useHienBinhLuan = () => useActionMutation(binhLuanApi.hien, LIEN_QUAN);
