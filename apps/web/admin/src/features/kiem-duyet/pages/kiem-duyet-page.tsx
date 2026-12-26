import {
  EmptyView,
  ErrorView,
  FilterTabs,
  LoadingView,
  PageHeader,
  Pagination,
} from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { cn } from '@gymbase/web-shared/lib';
import { Card, Select } from '@gymbase/web-shared/ui';
import { TRANG_THAI_KIEM_DUYET } from '@/core/nhan-chung';
import { ChiTietTepDialog } from '../components/chi-tiet-tep-dialog';
import { TheTep } from '../components/the-tep';
import { useHangCho } from '../hooks/use-kiem-duyet';

const TRANG_THAI_MAC_DINH = 'can_xem_xet';
const TABS = [TRANG_THAI_MAC_DINH, 'da_duyet', 'tu_choi', 'bi_go'].map((value) => ({
  value,
  label: TRANG_THAI_KIEM_DUYET.get(value).label,
}));
const LOAI_OPTIONS = [
  { value: 'anh', label: 'Ảnh' },
  { value: 'video', label: 'Video' },
];
const PHAM_VI_OPTIONS = [
  { value: 'cong_khai', label: 'Công khai' },
  { value: 'rieng_tu', label: 'Riêng tư' },
];
/** Tham số mở sẵn một tệp, để màn khác dẫn thẳng tới. */
const THAM_SO_XEM = 'xem';

/** Hàng chờ kiểm duyệt ảnh, video: việc gấp (điểm AI cao, có khiếu nại) được API xếp lên đầu. */
export function KiemDuyetPage() {
  const list = useListParams();
  const trangThai = list.getParam('trang_thai') || TRANG_THAI_MAC_DINH;
  const dangXem = list.getParam(THAM_SO_XEM);
  const query = useHangCho(list.params, {
    trang_thai: trangThai,
    loai_media: list.getParam('loai_media'),
    pham_vi: list.getParam('pham_vi'),
  });
  const teps = query.data?.data;
  const xem = (fileId: string) => list.setParam(THAM_SO_XEM, fileId, { keepPage: true });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Kiểm duyệt ảnh, video"
        description="Tệp AI không chắc chắn hoặc có người khiếu nại. Mở tệp riêng tư được ghi vào nhật ký."
      />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Lọc theo trạng thái"
          tabs={TABS}
          value={trangThai}
          onChange={(value) => list.setParam('trang_thai', value)}
        />
        <Select
          aria-label="Lọc theo loại tệp"
          className="w-auto"
          placeholder="Ảnh và video"
          options={LOAI_OPTIONS}
          value={list.getParam('loai_media')}
          onChange={(event) => list.setParam('loai_media', event.target.value)}
        />
        <Select
          aria-label="Lọc theo phạm vi"
          className="w-auto"
          placeholder="Mọi phạm vi"
          options={PHAM_VI_OPTIONS}
          value={list.getParam('pham_vi')}
          onChange={(event) => list.setParam('pham_vi', event.target.value)}
        />
      </div>

      {query.isPending && <LoadingView />}
      {query.error && !teps && (
        <ErrorView error={query.error} onRetry={() => void query.refetch()} />
      )}
      {teps?.length === 0 && (
        <Card>
          <EmptyView message="Không có tệp nào khớp điều kiện." />
        </Card>
      )}
      {teps && teps.length > 0 && (
        <div
          className={cn(
            'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
            query.isPlaceholderData && 'opacity-60 transition-opacity',
          )}
        >
          {teps.map((tep) => (
            <TheTep key={tep.file_id} tep={tep} onXem={() => xem(tep.file_id)} />
          ))}
        </div>
      )}
      {query.data && query.data.meta.total > 0 && (
        <Pagination
          meta={query.data.meta}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
        />
      )}
      {dangXem && <ChiTietTepDialog fileId={dangXem} onClose={() => xem('')} />}
    </div>
  );
}
