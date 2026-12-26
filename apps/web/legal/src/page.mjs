import { documents, homeDocument, languages, site } from '../site.config.mjs';
import { documentDir, relativeUrl, resolveDocLinks } from './links.mjs';

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function effectiveText(language) {
  const date = new Date(`${site.effectiveDate}T00:00:00Z`);
  const format = new Intl.DateTimeFormat(language.dateLocale, {
    ...language.dateFormat,
    timeZone: 'UTC',
  });
  return `${language.effectiveLabel} ${format.format(date)}`;
}

function documentLinks(language, fromDir, currentSlug) {
  return documents
    .map(({ slug, title }) => {
      const current = slug === currentSlug ? ' aria-current="page"' : '';
      const href = relativeUrl(fromDir, documentDir(language, slug));
      return `<a href="${href}"${current}>${escapeHtml(title[language.code])}</a>`;
    })
    .join('');
}

/** Trang gốc của ngôn ngữ đổi sang trang gốc ngôn ngữ kia; trang tài liệu đổi sang cùng tài liệu. */
function languageLinks(current, fromDir, slug, isHome) {
  return languages
    .map((language) => {
      const target = isHome ? language.path : documentDir(language, slug);
      const active = language === current ? ' aria-current="true"' : '';
      return `<a lang="${language.code}" href="${relativeUrl(fromDir, target)}"${active}>${language.name}</a>`;
    })
    .join('');
}

/**
 * Dựng một trang HTML hoàn chỉnh cho một tài liệu ở một ngôn ngữ.
 * `dir` là thư mục xuất của trang; mọi liên kết tính tương đối từ đó.
 */
export function renderPage({ doc, language, dir }) {
  const { title } = documents.find((d) => d.slug === doc.slug);
  const otherTitles = languages.filter((l) => l !== language).map((l) => title[l.code]);
  const isHome = dir === language.path && doc.slug === homeDocument;
  const mail = `<a href="mailto:${site.email}">${site.email}</a>`;
  const toc = doc.sections
    .map((s) => `<li><a href="#${s.id}">${escapeHtml(s.title)}</a></li>`)
    .join('');

  return `<!doctype html>
<html lang="${language.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title[language.code])} | GymBase</title>
<link rel="stylesheet" href="${relativeUrl(dir, 'styles.css', { isFile: true })}">
</head>
<body>
<div class="sheet">
<header><div class="bar"><a class="brand" href="${relativeUrl(dir, language.path)}">Gym<span>Base</span></a><nav>${documentLinks(language, dir, doc.slug)}</nav></div></header>
<main>
<div class="hero"><h1>${escapeHtml(title[language.code])}</h1><p class="sub">${escapeHtml(otherTitles.join(' · '))}</p><p class="meta">${site.studioName} · ${site.version} · ${effectiveText(language)}</p><div class="lang">${languageLinks(language, dir, doc.slug, isHome)}</div></div>
<div class="layout"><aside><p>${language.tocLabel}</p><ol>${toc}</ol></aside><article>
${resolveDocLinks(doc.html, language, dir)}
</article></div>
<footer><div><strong>${site.studioName} · ${site.operatorName}</strong> · ${mail}<p>${documentLinks(language, dir, doc.slug)}</p></div></footer>
</main>
</div>
</body>
</html>
`;
}
