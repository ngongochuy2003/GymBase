import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from './client';
import { fetchPage } from './page-api';
import { DEFAULT_LIST_PARAMS } from './paging';

const clientReturning = (data: unknown) => {
  const get = vi.fn().mockResolvedValue({ data });
  return { client: { get } as unknown as ApiClient, get };
};

describe('fetchPage', () => {
  it('bỏ tham số rỗng, giữ tham số riêng của endpoint', async () => {
    const page = { data: [], meta: {} };
    const { client, get } = clientReturning(page);

    await expect(
      fetchPage(client, '/xac-minh-pt', DEFAULT_LIST_PARAMS, {
        trang_thai: 'cho_duyet',
        khac: undefined,
        rong: '',
      }),
    ).resolves.toBe(page);

    expect(get.mock.calls[0]?.[1]).toMatchObject({
      params: { page: 1, page_size: 20, trang_thai: 'cho_duyet' },
    });
    expect(Object.keys(get.mock.calls[0]?.[1].params)).toHaveLength(3);
  });

  it('đổi dạng danh sách cũ sang data và meta', async () => {
    const { client } = clientReturning({ items: ['a', 'b'], total: 42, page: 3, page_size: 20 });

    await expect(fetchPage(client, '/bao-cao', DEFAULT_LIST_PARAMS)).resolves.toEqual({
      data: ['a', 'b'],
      meta: { page: 3, page_size: 20, total: 42, total_page: 3, ranger: { from: 41, to: 42 } },
    });
  });

  it('danh sách cũ không có dòng nào', async () => {
    const { client } = clientReturning({ items: [], total: 0, page: 1, page_size: 20 });
    const { meta } = await fetchPage(client, '/bao-cao', DEFAULT_LIST_PARAMS);
    expect(meta).toMatchObject({ total_page: 0, ranger: { from: 0, to: 0 } });
  });
});
