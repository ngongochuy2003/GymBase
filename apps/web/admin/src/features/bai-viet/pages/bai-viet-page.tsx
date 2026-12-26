import { FilterTabs, PageHeader, SearchInput } from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { BangBaiViet } from '../components/bang-bai-viet';
import { BangBinhLuan } from '../components/bang-binh-luan';

const BAI_VIET = 'bai-viet';
const BINH_LUAN = 'binh-luan';
const TABS = [
  { value: BAI_VIET, label: 'Bài viết' },
  { value: BINH_LUAN, label: 'Bình luận' },
];

/** Bài viết và bình luận trên bảng tin. Admin chỉ ẩn hoặc hiện, không sửa lời của người dùng. */
export function BaiVietPage() {
  const list = useListParams();
  const muc = list.getParam('muc') === BINH_LUAN ? BINH_LUAN : BAI_VIET;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Bài viết và bình luận"
        description="Ẩn nội dung vi phạm hoặc hiện lại nội dung ẩn nhầm."
      />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Loại nội dung"
          tabs={TABS}
          value={muc}
          onChange={(value) =>
            list.setParams({ muc: value === BAI_VIET ? '' : value, bai_viet_id: '' })
          }
        />
        <SearchInput
          className="w-full sm:w-72"
          placeholder="Tìm trong nội dung"
          value={list.params.search}
          onSearch={list.setSearch}
        />
      </div>
      {muc === BAI_VIET ? (
        <BangBaiViet
          list={list}
          onXemBinhLuan={(baiVietId) => list.setParams({ muc: BINH_LUAN, bai_viet_id: baiVietId })}
        />
      ) : (
        <BangBinhLuan list={list} />
      )}
    </div>
  );
}
