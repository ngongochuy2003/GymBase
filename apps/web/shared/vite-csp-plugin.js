/**
 * Plugin Vite gắn Content-Security-Policy vào `index.html` của bản build (không áp dụng lúc dev vì
 * Vite cần script nội tuyến để nạp lại nóng). Chính sách chặn script ngoài và script nội tuyến, nên một
 * lỗ hổng XSS khó chạy được mã lạ hay gửi token ra máy chủ khác.
 *
 * `frame-ancestors` không đặt được qua thẻ meta: máy chủ tĩnh phải trả header (xem docs/onboarding/web-base.md).
 *
 * @param {{ connectSrc?: string[], imgSrc?: string[], mediaSrc?: string[] }} [options] Nguồn được phép gọi API, nạp ảnh và video thêm ngoài chính trang.
 * @returns {import('vite').Plugin}
 */
export function cspPlugin({ connectSrc = [], imgSrc = [], mediaSrc = [] } = {}) {
  const directives = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    // Thư viện giao diện đặt style nội tuyến (vị trí hộp thoại, thông báo nổi).
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...imgSrc],
    'media-src': ["'self'", 'blob:', ...mediaSrc],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...connectSrc],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  const content = Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
  return {
    name: 'gymbase-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content },
        injectTo: 'head-prepend',
      },
    ],
  };
}
