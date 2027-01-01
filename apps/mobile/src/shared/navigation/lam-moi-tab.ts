import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';

/** Dữ liệu cần mới khi mở lại từng tab, theo tên route. Tab giữ nguyên màn nên react-query không tự tải lại như khi dựng màn mới. */
const DU_LIEU_CUA_TAB: Record<string, readonly QueryKey[]> = {
  home: [['feed', 'posts']],
  route: [['lo-trinh'], ['quyen-han']],
  'tin-nhan': [['tin-nhan', 'hoi-thoai']],
  profile: [['ho-so-cong-khai']],
};

const daTaiThemTrang = (data: unknown) =>
  ((data as InfiniteData<unknown> | undefined)?.pages?.length ?? 0) > 1;

/**
 * Tải lại dữ liệu đã cũ (quá `staleTime`) đang hiện ở tab vừa mở. Danh sách đã tải thêm trang thì giữ nguyên: tải lại cả chuỗi trang
 * vừa nặng vừa làm nhảy chỗ đang xem, muốn mới thì kéo xuống.
 */
export function lamMoiKhiMoTab(client: QueryClient, tab: string): void {
  for (const queryKey of DU_LIEU_CUA_TAB[tab] ?? []) {
    void client.refetchQueries(
      {
        queryKey,
        type: 'active',
        stale: true,
        predicate: (query) => !daTaiThemTrang(query.state.data),
      },
      // Lần mở đầu tiên màn vừa tự gọi: không hủy để gọi lại.
      { cancelRefetch: false },
    );
  }
}
