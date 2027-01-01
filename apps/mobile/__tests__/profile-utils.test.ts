import { act, renderHook } from '@testing-library/react-native';
import { useCuonToiO } from '@/features/profile/hooks/use-cuon-toi-o';
import { chuanHoaWebsite, loiNamCap } from '@/features/profile/utils/ho-so-helpers';

test.each([
  ['', ''],
  ['  ', ''],
  ['gymbase.vn', 'https://gymbase.vn'],
  ['http://gymbase.vn/a?b=1', 'http://gymbase.vn/a?b=1'],
  ['abc', null],
  ['a b.vn', null],
  ['javascript:alert(1)', null],
  ['ftp://gymbase.vn', null],
])('website "%s" thành %s', (go, ket) => {
  expect(chuanHoaWebsite(go)).toBe(ket);
});

test.each(['', '1950', '2026'])('năm cấp "%s" hợp lệ', (nam) => {
  expect(loiNamCap(nam, 2026)).toBeUndefined();
});
test.each(['1949', '2027', '9999', '20a3', '23'])('năm cấp "%s" bị từ chối', (nam) => {
  expect(loiNamCap(nam, 2026)).toBe('Năm cấp phải từ 1950 đến 2026.');
});

test('cuộn tới ô = vị trí khối cộng vị trí ô trong khối', async () => {
  const { result } = await renderHook(() => useCuonToiO());
  const scrollTo = jest.fn();
  const taiY = (y: number) => ({ nativeEvent: { layout: { y } } }) as never;
  await act(async () => {
    result.current.cuonRef.current = { scrollTo } as never;
    result.current.ghiViTri('khoi')(taiY(500));
    result.current.ghiViTri('o', 'khoi')(taiY(60));
    result.current.cuonToi('o');
    result.current.cuonToi('khong_co');
  });

  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith({ y: 548, animated: true });
});
