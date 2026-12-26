import { act, renderHook } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useListParams } from './use-list-params';

const renderAt = (url: string) =>
  renderHook(() => useListParams(), {
    wrapper: ({ children }: PropsWithChildren) => (
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    ),
  });

describe('useListParams, tham số riêng', () => {
  it('đổi điều kiện lọc thì về trang 1', () => {
    const { result } = renderAt('/?page=3');
    act(() => result.current.setParam('trang_thai', 'moi'));
    expect(result.current.getParam('trang_thai')).toBe('moi');
    expect(result.current.params.page).toBe(1);
  });

  it('chọn một dòng thì giữ nguyên trang', () => {
    const { result } = renderAt('/?page=3');
    act(() => result.current.setParam('chon', 'a1', { keepPage: true }));
    expect(result.current.params.page).toBe(3);
  });

  it('đổi nhiều tham số một lần, giá trị rỗng thì bỏ khỏi URL', () => {
    const { result } = renderAt('/?cap_tren=x');
    act(() => result.current.setParams({ loai: 'khu_vuc', cap_tren: '' }));
    expect(result.current.getParam('loai')).toBe('khu_vuc');
    expect(result.current.getParam('cap_tren')).toBe('');
  });
});
