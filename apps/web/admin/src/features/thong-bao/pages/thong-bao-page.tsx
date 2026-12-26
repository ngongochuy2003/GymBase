import { PageHeader, QueryTable } from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { SoanThongBao } from '../components/soan-thong-bao';
import { THONG_BAO_COLUMNS } from '../components/thong-bao-columns';
import { useDotThongBao } from '../hooks/use-thong-bao';

export function ThongBaoPage() {
  const list = useListParams();
  const query = useDotThongBao(list.params);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Thông báo"
        description="Gửi tới mục Thông báo trong app và màn hình khóa của điện thoại đã đăng ký."
      />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
        <SoanThongBao />
        <QueryTable
          columns={THONG_BAO_COLUMNS}
          getRowId={(row) => row.id}
          query={query}
          list={list}
          emptyMessage="Chưa gửi thông báo nào."
        />
      </div>
    </div>
  );
}
