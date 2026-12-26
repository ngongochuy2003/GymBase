import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toApiError } from '../api/api-error';

/**
 * Đổ lỗi từ API vào form: lỗi theo trường (`errors` của ProblemDetails) gắn vào đúng ô nhập,
 * phần còn lại trả về để hiện chung ở đầu form. Trả `null` khi mọi lỗi đã gắn vào ô.
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  const apiError = toApiError(error);
  const matched = fields.filter((field) => apiError.fieldErrors[field]?.length);
  matched.forEach((field, index) =>
    setError(
      field,
      { type: 'server', message: apiError.fieldErrors[field]?.[0] },
      { shouldFocus: index === 0 },
    ),
  );
  return matched.length ? null : apiError.message;
}
