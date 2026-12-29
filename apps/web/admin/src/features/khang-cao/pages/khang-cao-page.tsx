import {
  EmptyView,
  ErrorView,
  FilterTabs,
  LoadingView,
  PageHeader,
  Pagination,
} from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { Card } from '@gymbase/web-shared/ui';
import { TheKhangCao } from '../components/the-khang-cao';
import { useKhangCao } from '../hooks/use-khang-cao';

const TABS = [
  { value: 'cho_duyet', label: 'Chờ duyệt' },
  { value: 'chap_nhan', label: 'Đã mở khóa' },
  { value: 'tu_choi', label: 'Từ chối' },
];

export function KhangCaoPage() {
  const list = useListParams();
  const trangThai = list.getParam('trang_thai') || 'cho_duyet';
  const query = useKhangCao(list.params, { trang_thai: trangThai });
  const khangCaos = query.data?.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Kháng cáo"
        description="Người bị khóa tài khoản gửi yêu cầu mở khóa từ app."
      />
      <FilterTabs
        label="Lọc theo trạng thái"
        tabs={TABS}
        value={trangThai}
        onChange={(value) => list.setParam('trang_thai', value)}
      />
      {query.isPending && <LoadingView />}
      {query.error && !khangCaos && (
        <ErrorView error={query.error} onRetry={() => void query.refetch()} />
      )}
      {khangCaos?.length === 0 && (
        <Card>
          <EmptyView message="Không có yêu cầu nào ở mục này." />
        </Card>
      )}
      {khangCaos?.map((khangCao) => (
        <TheKhangCao key={khangCao.id} khangCao={khangCao} />
      ))}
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
