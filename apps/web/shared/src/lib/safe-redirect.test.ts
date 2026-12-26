import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './safe-redirect';

describe('safeRedirectPath', () => {
  it('giữ đường dẫn nội bộ', () => {
    expect(safeRedirectPath('/tai-khoan?page=2', '/')).toBe('/tai-khoan?page=2');
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    42,
    null,
  ])('từ chối %s', (target) => {
    expect(safeRedirectPath(target, '/home')).toBe('/home');
  });
});
