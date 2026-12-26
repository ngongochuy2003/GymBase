import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';

import { documents, homeDocument, languages } from '../site.config.mjs';
import { loadDocument } from './content.mjs';
import { documentDir } from './links.mjs';
import { renderPage } from './page.mjs';
import { validate } from './validate.mjs';

const DIST = new URL('../dist/', import.meta.url);
const checkOnly = process.argv.includes('--check');

async function loadAll() {
  const loaded = new Map();
  for (const language of languages) {
    for (const { slug } of documents) {
      loaded.set(`${language.code}/${slug}`, await loadDocument(slug, language.code));
    }
  }
  return loaded;
}

/** Mỗi tài liệu một thư mục riêng (URL ổn định, không cần JavaScript) và thêm trang gốc cho từng ngôn ngữ. */
function listPages(loaded) {
  return languages.flatMap((language) => [
    { language, dir: language.path, doc: loaded.get(`${language.code}/${homeDocument}`) },
    ...documents.map(({ slug }) => ({
      language,
      dir: documentDir(language, slug),
      doc: loaded.get(`${language.code}/${slug}`),
    })),
  ]);
}

async function writePages(pages) {
  await rm(DIST, { recursive: true, force: true });
  for (const page of pages) {
    const dir = new URL(page.dir ? `${page.dir}/` : './', DIST);
    await mkdir(dir, { recursive: true });
    await writeFile(new URL('index.html', dir), renderPage(page));
  }
  await copyFile(new URL('./styles.css', import.meta.url), new URL('styles.css', DIST));
}

const loaded = await loadAll();
const errors = validate(loaded, languages, documents);
if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const pages = listPages(loaded);
if (checkOnly) {
  pages.forEach(renderPage);
  console.log(`Nội dung hợp lệ: ${pages.length} trang.`);
} else {
  await writePages(pages);
  console.log(`Đã dựng ${pages.length} trang vào dist/.`);
}
