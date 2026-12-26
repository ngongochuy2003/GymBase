import { expect, it } from 'vitest';
import { TONES, toneOf } from './tone';

it('cùng tên luôn ra cùng tông', () => {
  expect(toneOf('Lê Minh Quân')).toBe(toneOf('Lê Minh Quân'));
});

it('luôn trả tông có trong danh sách, kể cả tên rỗng', () => {
  for (const name of ['', 'Nguyễn Mai Anh', '😀']) expect(TONES).toContain(toneOf(name));
});

it('tên khác nhau trải ra nhiều tông', () => {
  const names = [
    'Lê Minh Quân',
    'Nguyễn Mai Anh',
    'Trần Bảo Ngọc',
    'Hoàng Gia Huy',
    'Vũ Thảo Linh',
  ];
  expect(new Set(names.map(toneOf)).size).toBeGreaterThan(2);
});
