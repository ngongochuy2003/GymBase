import { describe, expect, it } from 'vitest';
import { DEFAULT_LIST_PARAMS, formatFilter, parseFilter, parseSort, toPagingQuery } from './paging';

describe('paging', () => {
  it('đọc sort theo cú pháp của API', () => {
    expect(parseSort('-ngay_tao,ho_ten')).toEqual([
      { column: 'ngay_tao', desc: true },
      { column: 'ho_ten', desc: false },
    ]);
    expect(parseSort(null)).toEqual([]);
    expect(parseSort('-,')).toEqual([]);
  });

  it('đọc filter, bỏ điều kiện sai cú pháp và giữ dấu hai chấm trong giá trị', () => {
    expect(parseFilter('vai_tro:eq:Admin,sai,cot:la:x,ngay_tao:gte:2026-11-01T00:00:00Z')).toEqual([
      { column: 'vai_tro', operator: 'eq', value: 'Admin' },
      { column: 'ngay_tao', operator: 'gte', value: '2026-11-01T00:00:00Z' },
    ]);
  });

  it('ghi filter rồi đọc lại ra đúng giá trị cũ', () => {
    const rules = [{ column: 'dang_hoat_dong', operator: 'eq', value: 'true' } as const];
    expect(parseFilter(formatFilter(rules))).toEqual(rules);
  });

  it('chỉ gửi lên API phần khác mặc định', () => {
    expect(toPagingQuery(DEFAULT_LIST_PARAMS)).toEqual({ page: 1, page_size: 20 });
    expect(
      toPagingQuery({
        page: 2,
        page_size: 50,
        search: '  an ',
        sort: [{ column: 'ho_ten', desc: true }],
        filter: [{ column: 'vai_tro', operator: 'eq', value: 'User' }],
      }),
    ).toEqual({ page: 2, page_size: 50, search: 'an', sort: '-ho_ten', filter: 'vai_tro:eq:User' });
  });
});
