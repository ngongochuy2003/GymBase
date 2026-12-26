import { readFile } from 'node:fs/promises';

import { site } from '../site.config.mjs';

const CONTENT_DIR = new URL('../content/', import.meta.url);

/** Đọc một tài liệu: điền `{{biến}}`, gắn nhãn cột cho bảng, rút danh sách mục để dựng mục lục. */
export async function loadDocument(slug, lang) {
  const raw = await readFile(new URL(`${lang}/${slug}.html`, CONTENT_DIR), 'utf8');
  const html = labelTableCells(fillTokens(raw, `${lang}/${slug}`));
  return { slug, lang, html, sections: readSections(html) };
}

/** Thay `{{tên}}` bằng giá trị trong `site`; tên lạ là lỗi để không lọt ra trang công khai. */
function fillTokens(html, where) {
  return html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in site)) throw new Error(`${where}: biến {{${key}}} không có trong site.config.mjs`);
    return site[key];
  });
}

/** Mỗi mục là `<section id="..."><h2>1. Tiêu đề</h2>`; số thứ tự do `<ol>` của mục lục tự đánh. */
function readSections(html) {
  return [...html.matchAll(/<section id="([^"]+)">\s*<h2>([\s\S]*?)<\/h2>/g)].map((m) => ({
    id: m[1],
    title: m[2]
      .replace(/<[^>]+>/g, '')
      .replace(/^\s*\d+\.\s*/, '')
      .replace(/\s+/g, ' ')
      .trim(),
  }));
}

/** Màn hẹp hiện bảng dạng thẻ, mỗi ô cần `data-label` là tên cột: lấy từ `<th>` thay vì gõ tay. */
function labelTableCells(html) {
  return html.replace(/<table>[\s\S]*?<\/table>/g, (table) => {
    const labels = [...table.matchAll(/<th(?:\s[^>]*)?>([\s\S]*?)<\/th>/g)].map((m) =>
      m[1].replace(/\s+/g, ' ').trim(),
    );
    return table.replace(/<tr>([\s\S]*?)<\/tr>/g, (row) => {
      let column = 0;
      return row.replace(/<td>/g, () => `<td data-label="${labels[column++] ?? ''}">`);
    });
  });
}
