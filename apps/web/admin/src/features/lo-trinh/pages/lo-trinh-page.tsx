import { PageHeader, QueryTable, SearchInput } from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { Select } from '@gymbase/web-shared/ui';
import { LO_TRINH_COLUMNS } from '../components/lo-trinh-columns';
import { CO_PT_OPTIONS, LOAI_LO_TRINH, TRANG_THAI_LO_TRINH } from '../config/nhan-lo-trinh';
import { useLoTrinh } from '../hooks/use-lo-trinh';

/** Các ô lọc; `name` là tên tham số của `GET /lo-trinh`. */
const BO_LOC = [
  { name: 'trang_thai', tatCa: 'Mọi trạng thái', options: TRANG_THAI_LO_TRINH.options },
  { name: 'loai_lo_trinh', tatCa: 'Mọi loại', options: LOAI_LO_TRINH.options },
  { name: 'co_pt', tatCa: 'Có hoặc không có PT', options: CO_PT_OPTIONS },
] as const;

export function LoTrinhPage() {
  const list = useListParams();
  const query = useLoTrinh(
    list.params,
    Object.fromEntries(BO_LOC.map(({ name }) => [name, list.getParam(name)])),
  );
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Lộ trình"
        description="Theo dõi để hỗ trợ PT và học viên. Chỉ xem, không có dữ liệu sức khỏe."
      />
      <div className="flex flex-wrap gap-3">
        <SearchInput
          className="w-full sm:w-72"
          placeholder="Tìm theo tên lộ trình"
          value={list.params.search}
          onSearch={list.setSearch}
        />
        {BO_LOC.map(({ name, tatCa, options }) => (
          <Select
            key={name}
            aria-label={tatCa}
            className="w-auto"
            placeholder={tatCa}
            options={options}
            value={list.getParam(name)}
            onChange={(event) => list.setParam(name, event.target.value)}
          />
        ))}
      </div>
      <QueryTable
        columns={LO_TRINH_COLUMNS}
        getRowId={(row) => row.id}
        query={query}
        list={list}
        emptyMessage="Không có lộ trình nào khớp điều kiện."
      />
    </div>
  );
}
