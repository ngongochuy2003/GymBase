import { PageHeader, QueryTable } from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { Input, Select } from '@gymbase/web-shared/ui';
import { NHAT_KY_COLUMNS } from '../components/nhat-ky-columns';
import { HANH_DONG, LOAI_DOI_TUONG } from '../config/nhan-nhat-ky';
import { useNhatKy } from '../hooks/use-nhat-ky';

const NGAY = [
  { name: 'tu_ngay', label: 'Từ ngày' },
  { name: 'den_ngay', label: 'Đến ngày' },
] as const;

/** Ai đã làm gì, lúc nào, với đối tượng nào. Chỉ xem, không sửa hay xóa được. */
export function NhatKyPage() {
  const list = useListParams();
  const { getParam, setParam } = list;
  const query = useNhatKy(list.params, {
    hanh_dong: getParam('hanh_dong'),
    loai_doi_tuong: getParam('loai_doi_tuong'),
    tu_ngay: getParam('tu_ngay'),
    den_ngay: getParam('den_ngay'),
  });
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Nhật ký"
        description="Ai đã làm gì và lúc nào. Không sửa hay xóa được từ đây."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Lọc theo thao tác"
          className="w-auto"
          placeholder="Mọi thao tác"
          options={HANH_DONG.options}
          value={getParam('hanh_dong')}
          onChange={(event) => setParam('hanh_dong', event.target.value)}
        />
        <Select
          aria-label="Lọc theo đối tượng"
          className="w-auto"
          placeholder="Mọi đối tượng"
          options={LOAI_DOI_TUONG.options}
          value={getParam('loai_doi_tuong')}
          onChange={(event) => setParam('loai_doi_tuong', event.target.value)}
        />
        {NGAY.map(({ name, label }) => (
          <label key={name} className="flex items-center gap-2 text-sm">
            {label}
            <Input
              type="date"
              className="w-auto"
              value={getParam(name)}
              onChange={(event) => setParam(name, event.target.value)}
            />
          </label>
        ))}
      </div>
      <QueryTable
        columns={NHAT_KY_COLUMNS}
        getRowId={(row) => row.id}
        query={query}
        list={list}
        emptyMessage="Không có thao tác nào khớp điều kiện."
      />
    </div>
  );
}
