import { posix } from 'node:path';

/** Thư mục xuất của một tài liệu, tính từ gốc site (`''` là gốc). */
export function documentDir(language, slug) {
  return posix.join(language.path, slug);
}

/** URL tương đối từ thư mục trang hiện tại tới một thư mục hoặc tệp khác: site chạy được ở mọi đường dẫn gốc. */
export function relativeUrl(fromDir, to, { isFile = false } = {}) {
  const relative = posix.relative(fromDir || '.', to || '.');
  if (isFile) return relative;
  return relative === '' ? './' : `${relative}/`;
}

/** Liên kết sang tài liệu khác trong nội dung viết `doc:slug` hoặc `doc:slug#mục`. */
export const DOC_LINK = /href="doc:([a-z0-9-]+)(#[a-z0-9-]+)?"/g;

/** Đổi `doc:slug#mục` thành URL tương đối theo ngôn ngữ và vị trí của trang đang dựng. */
export function resolveDocLinks(html, language, fromDir) {
  return html.replace(DOC_LINK, (_, slug, hash = '') => {
    return `href="${relativeUrl(fromDir, documentDir(language, slug))}${hash}"`;
  });
}
