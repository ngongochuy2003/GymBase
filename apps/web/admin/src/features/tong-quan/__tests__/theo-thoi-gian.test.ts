import { describe, expect, it } from 'vitest';
import { mocCaoNhat, taoCot } from '../lib/theo-thoi-gian';

const taoDiem = (soNgay: number) =>
  Array.from({ length: soNgay }, (_, i) => ({
    ngay: new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10),
    tai_khoan_moi: 1,
    bai_viet_moi: 0,
    check_in: i,
  }));

describe('taoCot', () => {
  it('kỳ ngắn: mỗi ngày một cột', () => {
    const cot = taoCot(taoDiem(30), 'check_in');
    expect(cot).toHaveLength(30);
    expect(cot[1]).toEqual({ nhan: '02/10', giaTri: 1 });
  });

  it('kỳ dài: gộp theo tuần, không mất ngày nào, tuần cuối đủ bảy ngày', () => {
    const cot = taoCot(taoDiem(90), 'tai_khoan_moi');
    expect(cot).toHaveLength(13);
    expect(cot.reduce((tong, c) => tong + c.giaTri, 0)).toBe(90);
    expect(cot.at(-1)?.giaTri).toBe(7);
    expect(cot[0]?.nhan).toBe('01/10 đến 06/10');
  });
});

describe('mocCaoNhat', () => {
  it.each([
    [0, 2],
    [2, 2],
    [3, 4],
    [7, 10],
    [18, 20],
    [35, 40],
    [101, 200],
  ])('%i lên %i', (lonNhat, moc) => expect(mocCaoNhat(lonNhat)).toBe(moc));
});
