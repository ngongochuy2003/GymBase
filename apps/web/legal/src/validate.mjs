import { DOC_LINK } from './links.mjs';

/**
 * Kiểm tra nội dung trước khi dựng: các ngôn ngữ phải cùng bộ mục, liên kết nội bộ phải tới đích có thật.
 * Trả về danh sách lỗi (rỗng là đạt).
 */
export function validate(loaded, languages, documents) {
  const errors = [];
  const sectionIds = (lang, slug) => loaded.get(`${lang}/${slug}`).sections.map((s) => s.id);
  const [base, ...others] = languages;

  for (const { slug } of documents) {
    const expected = sectionIds(base.code, slug);
    expected.forEach((id, index) => {
      if (id !== `${slug}-${index + 1}`) {
        errors.push(`${base.code}/${slug}: mục thứ ${index + 1} phải có id "${slug}-${index + 1}"`);
      }
    });
    for (const other of others) {
      if (sectionIds(other.code, slug).join() !== expected.join()) {
        errors.push(`${other.code}/${slug}: bộ mục khác bản ${base.code}, hai ngôn ngữ phải khớp`);
      }
    }
  }

  for (const [key, doc] of loaded) {
    const ownIds = new Set(doc.sections.map((s) => s.id));
    for (const [, hash] of doc.html.matchAll(/href="#([^"]*)"/g)) {
      if (!ownIds.has(hash)) errors.push(`${key}: liên kết #${hash} không có đích`);
    }
    for (const [, slug, hash] of doc.html.matchAll(DOC_LINK)) {
      const target = loaded.get(`${doc.lang}/${slug}`);
      if (!target) errors.push(`${key}: liên kết doc:${slug} trỏ tới tài liệu không tồn tại`);
      else if (hash && !target.sections.some((s) => `#${s.id}` === hash)) {
        errors.push(`${key}: liên kết doc:${slug}${hash} không có đích`);
      }
    }
    for (const [href] of doc.html.matchAll(/href="(?!#|doc:|mailto:|https:)[^"]*"/g)) {
      errors.push(`${key}: ${href} phải là #mục, doc:slug, mailto: hoặc https:`);
    }
  }
  return errors;
}
