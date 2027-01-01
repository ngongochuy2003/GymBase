import { getMobClient } from '@/core/api/mobile-client';
import { layUrlTep } from '../src/shared/file/file-url';

jest.mock('@/core/api/mobile-client', () => ({ getMobClient: jest.fn() }));

const post = jest.fn();
const het = () => new Date(Date.now() + 15 * 60_000).toISOString();

beforeEach(() => {
  post.mockReset();
  (getMobClient as jest.Mock).mockReturnValue({ post });
});

describe('layUrlTep', () => {
  it('gộp các yêu cầu cùng nhịp thành một lần gọi POST /files/urls', async () => {
    post.mockResolvedValue({
      data: {
        data: [
          { file_id: 'a', url: 'http://s/a.jpg', het_han: het(), loai_mime: 'image/jpeg' },
          { file_id: 'b', url: 'http://s/b.jpg', het_han: het(), loai_mime: 'image/jpeg' },
        ],
      },
    });

    const [a, b, a2] = await Promise.all([layUrlTep('a'), layUrlTep('b'), layUrlTep('a')]);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/files/urls', { file_ids: ['a', 'b'] });
    expect(a.url).toBe('http://s/a.jpg');
    expect(a.mime).toBe('image/jpeg');
    expect(b.url).toBe('http://s/b.jpg');
    expect(a2.url).toBe('http://s/a.jpg');
    expect(a.hetHanMs).toBeGreaterThan(Date.now());
  });

  it('trả thêm URL ảnh xem trước khi server có', async () => {
    post.mockResolvedValue({
      data: {
        data: [
          { file_id: 'a', url: 'http://s/a.jpg', thumbnail_url: 'http://s/a.jpg.thumb.jpg', het_han: het(), loai_mime: 'image/jpeg' },
          { file_id: 'b', url: 'http://s/b.jpg', het_han: het(), loai_mime: 'image/jpeg' },
        ],
      },
    });

    const [a, b] = await Promise.all([layUrlTep('a'), layUrlTep('b')]);

    expect(a.thumbnailUrl).toBe('http://s/a.jpg.thumb.jpg');
    expect(b.thumbnailUrl).toBeUndefined();
  });

  it('tệp vắng trong kết quả thì từ chối riêng tệp đó', async () => {
    post.mockResolvedValue({
      data: { data: [{ file_id: 'a', url: 'http://s/a.jpg', het_han: het(), loai_mime: 'image/jpeg' }] },
    });

    const [ok, loi] = await Promise.allSettled([layUrlTep('a'), layUrlTep('khong-co')]);

    expect(ok.status).toBe('fulfilled');
    expect(loi.status).toBe('rejected');
  });

  it('lỗi mạng thì từ chối mọi yêu cầu trong lô', async () => {
    post.mockRejectedValue(new Error('mạng'));

    const kq = await Promise.allSettled([layUrlTep('x'), layUrlTep('y')]);

    expect(kq.map((k) => k.status)).toEqual(['rejected', 'rejected']);
  });

  it('hơn 100 tệp thì chia thành nhiều lần gọi', async () => {
    post.mockImplementation(async (_u: string, body: { file_ids: string[] }) => ({
      data: {
        data: body.file_ids.map((id) => ({ file_id: id, url: `http://s/${id}.jpg`, het_han: het(), loai_mime: 'image/jpeg' })),
      },
    }));

    await Promise.all(Array.from({ length: 150 }, (_, i) => layUrlTep(`f${i}`)));

    expect(post).toHaveBeenCalledTimes(2);
  });
});
