import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { ApiError, toApiError } from './api-error';

const httpError = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() };
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('lỗi', 'ERR_BAD_REQUEST', config, null, response);
};

describe('toApiError', () => {
  it('đọc ProblemDetails của lỗi 4xx', () => {
    const error = toApiError(
      httpError(409, {
        detail: 'Email đã được dùng.',
        code: 'USER_EMAIL_TAKEN',
        trace_id: 'abc',
        errors: { email: ['Email đã được dùng.'] },
      }),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: 'Email đã được dùng.',
      status: 409,
      code: 'USER_EMAIL_TAKEN',
      traceId: 'abc',
      fieldErrors: { email: ['Email đã được dùng.'] },
    });
  });

  it('không hiện nội dung server của lỗi 5xx', () => {
    const error = toApiError(httpError(500, { detail: 'NullReferenceException tại …' }));
    expect(error.message).toBe('Dịch vụ đang bận. Vui lòng thử lại.');
    expect(error.fieldErrors).toEqual({});
  });

  it('báo lỗi mạng khi không có response', () => {
    expect(toApiError(new AxiosError('Network Error', 'ERR_NETWORK')).code).toBe('NETWORK');
  });
});
