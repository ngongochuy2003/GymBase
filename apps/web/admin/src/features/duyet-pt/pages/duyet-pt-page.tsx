import {
  EmptyView,
  ErrorView,
  FilterTabs,
  LoadingView,
  PageHeader,
  Pagination,
  SearchInput,
} from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { cn } from '@gymbase/web-shared/lib';
import { Button, Card } from '@gymbase/web-shared/ui';
import { ArrowLeft } from 'lucide-react';
import { ChiTietPt } from '../components/chi-tiet-pt';
import { DanhSachPt } from '../components/danh-sach-pt';
import { TRANG_THAI_MAC_DINH, TRANG_THAI_TABS } from '../config/duyet-pt';
import { useDanhSachPt } from '../hooks/use-duyet-pt';

const THAM_SO_CHON = 'chon';

/** Duyệt hồ sơ PT: danh sách bên trái, hồ sơ đang chọn bên phải. Màn hẹp thì hiện từng phần. */
export function DuyetPtPage() {
  const list = useListParams();
  const trangThai = list.getParam('trang_thai') || TRANG_THAI_MAC_DINH;
  const dangChon = list.getParam(THAM_SO_CHON);
  const query = useDanhSachPt(list.params, { trang_thai: trangThai });
  const pts = query.data?.data;
  const chon = (taiKhoanId: string) => list.setParam(THAM_SO_CHON, taiKhoanId, { keepPage: true });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Duyệt PT"
        description="PT đã xác minh mới mời được học viên vào lộ trình. Hồ sơ chờ lâu nhất ở trên."
      />
      <div className={cn('flex flex-wrap gap-3', dangChon && 'hidden lg:flex')}>
        <FilterTabs
          label="Lọc theo trạng thái"
          tabs={TRANG_THAI_TABS}
          value={trangThai}
          onChange={(value) => list.setParam('trang_thai', value)}
        />
        <SearchInput
          className="w-full sm:w-72"
          placeholder="Tìm theo tên PT"
          value={list.params.search}
          onSearch={list.setSearch}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <Card className={cn('overflow-hidden', dangChon && 'hidden lg:block')}>
          {query.isPending && <LoadingView />}
          {query.error && !pts && (
            <ErrorView error={query.error} onRetry={() => void query.refetch()} />
          )}
          {pts?.length === 0 && <EmptyView message="Không có hồ sơ nào ở mục này." />}
          {pts && pts.length > 0 && <DanhSachPt pts={pts} dangChon={dangChon} onChon={chon} />}
          {query.data && query.data.meta.total > 0 && (
            <Pagination
              meta={query.data.meta}
              onPageChange={list.setPage}
              onPageSizeChange={list.setPageSize}
            />
          )}
        </Card>
        {dangChon ? (
          <div className="flex flex-col gap-3">
            <Button variant="ghost" className="w-fit lg:hidden" onClick={() => chon('')}>
              <ArrowLeft aria-hidden />
              Danh sách
            </Button>
            <ChiTietPt key={dangChon} taiKhoanId={dangChon} />
          </div>
        ) : (
          <Card className="hidden lg:block">
            <EmptyView message="Chọn một hồ sơ để xem chi tiết." />
          </Card>
        )}
      </div>
    </div>
  );
}
