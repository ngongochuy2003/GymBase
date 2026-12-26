import {
  ErrorView,
  FilterTabs,
  LoadingView,
  PageHeader,
  SearchInput,
} from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { Button, Select } from '@gymbase/web-shared/ui';
import { ArrowLeft, Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { LOAI_DANH_MUC } from '@/core/nhan-chung';
import { BangDanhMuc } from '../components/bang-danh-muc';
import { DanhMucFormDialog } from '../components/danh-muc-form-dialog';
import { laNhieuCap, TINH_TRANG_OPTIONS } from '../config/loai-danh-muc';
import { useLoaiDanhMuc } from '../hooks/use-danh-muc';
import { taoBoLoc } from '../lib/dieu-kien-loc';
import type { DanhMuc } from '../types';

const THAM_SO_CAP_TREN = 'cap_tren';
const SAP_XEP_MAC_DINH = [{ column: 'ten', desc: false }];

/** Các danh sách chọn trên app: mục tiêu, chuyên môn, trình độ, khu vực. */
export function DanhMucPage() {
  const list = useListParams();
  const { getParam, setParam, setParams, params } = list;
  const { data: loais, error, refetch } = useLoaiDanhMuc();
  const [dangThem, setDangThem] = useState(false);
  const loai = getParam('loai') || (loais?.[0]?.ma_dinh_danh ?? '');
  const capTrenId = getParam(THAM_SO_CAP_TREN);
  const tinhTrang = getParam('tinh_trang');

  const tabs = useMemo(
    () =>
      (loais ?? []).map(({ ma_dinh_danh, tong }) => ({
        value: ma_dinh_danh,
        label: LOAI_DANH_MUC.get(ma_dinh_danh).label,
        count: tong,
      })),
    [loais],
  );
  const moMucCon = useCallback(({ id }: DanhMuc) => setParam(THAM_SO_CAP_TREN, id), [setParam]);

  if (!loais)
    return error ? <ErrorView error={error} onRetry={() => void refetch()} /> : <LoadingView />;

  const xemCapCaoNhat = laNhieuCap(loai) && !capTrenId && !params.search;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Danh mục"
        description="Các lựa chọn người dùng thấy khi tạo hồ sơ trên app."
        actions={
          loai && (
            <Button onClick={() => setDangThem(true)}>
              <Plus aria-hidden />
              {capTrenId ? 'Thêm mục con' : 'Thêm danh mục'}
            </Button>
          )
        }
      />
      <FilterTabs
        label="Loại danh mục"
        tabs={tabs}
        value={loai}
        onChange={(value) => setParams({ loai: value, [THAM_SO_CAP_TREN]: '' })}
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          className="w-full sm:w-72"
          placeholder="Tìm theo tên, mã"
          value={params.search}
          onSearch={list.setSearch}
        />
        <Select
          aria-label="Lọc theo trạng thái"
          className="w-auto"
          placeholder="Mọi trạng thái"
          options={TINH_TRANG_OPTIONS}
          value={tinhTrang}
          onChange={(event) => setParam('tinh_trang', event.target.value)}
        />
        {capTrenId && (
          <Button variant="ghost" onClick={() => setParam(THAM_SO_CAP_TREN, '')}>
            <ArrowLeft aria-hidden />
            Về cấp cao nhất
          </Button>
        )}
      </div>
      {loai && (
        <BangDanhMuc
          list={list}
          params={{
            ...params,
            sort: params.sort.length ? params.sort : SAP_XEP_MAC_DINH,
            filter: taoBoLoc({ loai, capTrenId, tinhTrang, search: params.search }),
          }}
          onXemMucCon={xemCapCaoNhat ? moMucCon : undefined}
        />
      )}
      {dangThem && (
        <DanhMucFormDialog
          loai={loai}
          capTrenId={capTrenId || undefined}
          onClose={() => setDangThem(false)}
        />
      )}
    </div>
  );
}
