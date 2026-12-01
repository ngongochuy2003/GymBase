import { ApiError } from '@/core/api/api-error';

/** Câu báo lỗi của API khi gửi form: lỗi từng trường cụ thể thay cho câu chung. */
export function cauLoi(loi: Error, macDinh: string): string {
  if (!(loi instanceof ApiError)) return macDinh;
  return Object.values(loi.fieldErrors ?? {})[0]?.[0] ?? loi.message;
}
