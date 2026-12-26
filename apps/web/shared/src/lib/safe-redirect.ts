/**
 * Chỉ nhận đường dẫn nội bộ của app để quay lại sau khi đăng nhập. Giá trị lạ (URL tuyệt đối, `//host`,
 * `/\host`) trả về `fallback`, tránh bị lợi dụng để chuyển hướng người dùng ra trang ngoài.
 */
export function safeRedirectPath(target: unknown, fallback = '/'): string {
  if (typeof target !== 'string') return fallback;
  const isInternal = target.startsWith('/') && !target.startsWith('//') && !target.includes('\\');
  return isInternal ? target : fallback;
}
