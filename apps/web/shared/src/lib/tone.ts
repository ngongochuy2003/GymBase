/**
 * Tông màu trang trí của mục menu, trang và ảnh đại diện. Gắn bằng thuộc tính `data-tone`: phần tử con dùng
 * màu `section` sẽ theo tông đó. Giá trị màu ở `theme/tokens.css`.
 */
export const TONES = ['green', 'blue', 'amber', 'teal', 'violet', 'rose', 'orange'] as const;

export type Tone = (typeof TONES)[number];

/** Tông cố định của một tên: cùng tên luôn ra cùng màu ở mọi màn. */
export function toneOf(name: string): Tone {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return TONES[hash % TONES.length] ?? TONES[0];
}
