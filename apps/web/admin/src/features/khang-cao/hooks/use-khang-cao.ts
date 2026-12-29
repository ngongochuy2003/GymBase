import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { useActionMutation, usePageQuery } from '@gymbase/web-shared/hooks';
import { khangCaoApi } from '../api/khang-cao-api';

const RESOURCE = 'khang-cao';

export const useKhangCao = (params: ListParams, query: QueryValues) =>
  usePageQuery(RESOURCE, khangCaoApi.layDanhSach, params, query);

/** Chấp nhận kháng cáo là mở khóa nên danh sách tài khoản cũng phải tải lại. */
export const useDuyetKhangCao = () => useActionMutation(khangCaoApi.duyet, [RESOURCE, 'tai-khoan']);

export const useTuChoiKhangCao = () => useActionMutation(khangCaoApi.tuChoi, [RESOURCE]);
