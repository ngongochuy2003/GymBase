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
import { TheBaoCao } from '../components/the-bao-cao';
import { LOAI_DOI_TUONG, TRANG_THAI_MAC_DINH, TRANG_THAI_TABS } from '../config/nhan-bao-cao';
import { useBaoCao } from '../hooks/use-bao-cao';

const BAT = 'true';

export function BaoCaoPage() {
  const list = useListParams();
  const trangThai = list.getParam('trang_thai') || TRANG_THAI_MAC_DINH;
  const chiNghiemTrong = list.getParam('chi_nghiem_trong');
  const query = useBaoCao(list.params, {
    trang_thai: trangThai,
    loai_doi_tuong: list.getParam('loai_doi_tuong'),
    chi_nghiem_trong: chiNghiemTrong,
  });
  const baoCaos = query.data?.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Báo cáo vi phạm"
        description="Nội dung người dùng báo cáo từ app. Tin nhắn chỉ hiện đúng tin bị báo cáo."
      />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Lọc theo trạng thái"
          tabs={TRANG_THAI_TABS}
          value={trangThai}
          onChange={(value) => list.setParam('trang_thai', value)}
        />
        <Select
          aria-label="Lọc theo loại nội dung"
          className="w-auto"
          placeholder="Mọi loại nội dung"
          options={LOAI_DOI_TUONG.options}
          value={list.getParam('loai_doi_tuong')}
          onChange={(event) => list.setParam('loai_doi_tuong', event.target.value)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={chiNghiemTrong === BAT}
            onChange={(event) => list.setParam('chi_nghiem_trong', event.target.checked ? BAT : '')}
          />
          Chỉ báo cáo nghiêm trọng
        </label>
      </div>
      {query.isPending && <LoadingView />}
      {query.error && !baoCaos && (
        <ErrorView error={query.error} onRetry={() => void query.refetch()} />
      )}
      {baoCaos?.length === 0 && (
        <Card>
          <EmptyView message="Không có báo cáo nào ở mục này." />
        </Card>
      )}
      <div
        className={cn(
          'flex flex-col gap-4',
          query.isPlaceholderData && 'opacity-60 transition-opacity',
        )}
      >
        {baoCaos?.map((baoCao) => (
          <TheBaoCao key={baoCao.id} baoCao={baoCao} />
        ))}
      </div>
      {query.data && query.data.meta.total > 0 && (
        <Pagination
          meta={query.data.meta}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
        />
      )}
    </div>
  );
}
