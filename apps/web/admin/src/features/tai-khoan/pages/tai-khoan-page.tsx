import { useSession } from '@gymbase/web-shared/auth';
import { PageHeader, QueryTable, SearchInput } from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { Button, Select } from '@gymbase/web-shared/ui';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildTaiKhoanColumns } from '../components/tai-khoan-columns';
import { TaiKhoanDialog, type TaiKhoanAction } from '../components/tai-khoan-dialogs';
import { TaiKhoanFormDialog } from '../components/tai-khoan-form-dialog';
import { TRANG_THAI_OPTIONS, VAI_TRO_OPTIONS } from '../config/vai-tro';
import { taiKhoanHooks } from '../hooks/use-tai-khoan';
import type { TaiKhoan } from '../types';

/** Hộp thoại đang mở; `null` là không có. */
type DialogState = { action: 'tao' } | { action: TaiKhoanAction; taiKhoan: TaiKhoan } | null;

export function TaiKhoanPage() {
  const { user } = useSession();
  const list = useListParams();
  const query = taiKhoanHooks.useList(list.params);
  const [dialog, setDialog] = useState<DialogState>(null);
  const close = () => setDialog(null);

  const columns = useMemo(
    () =>
      buildTaiKhoanColumns({
        currentUserId: user?.id,
        onAction: (action, taiKhoan) => setDialog({ action, taiKhoan }),
      }),
    [user?.id],
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Tài khoản"
        description="Bấm vào tên để xem hồ sơ, gói dịch vụ, thiết bị và phiên đăng nhập."
        actions={
          <Button onClick={() => setDialog({ action: 'tao' })}>
            <Plus aria-hidden />
            Tạo tài khoản
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <SearchInput
          className="w-full sm:w-72"
          placeholder="Tìm theo tên, email"
          value={list.params.search}
          onSearch={list.setSearch}
        />
        <Select
          aria-label="Lọc theo vai trò"
          className="w-auto"
          placeholder="Tất cả vai trò"
          options={VAI_TRO_OPTIONS}
          value={list.getFilter('vai_tro')}
          onChange={(event) => list.setFilter('vai_tro', event.target.value)}
        />
        <Select
          aria-label="Lọc theo trạng thái"
          className="w-auto"
          placeholder="Tất cả trạng thái"
          options={TRANG_THAI_OPTIONS}
          value={list.getFilter('dang_hoat_dong')}
          onChange={(event) => list.setFilter('dang_hoat_dong', event.target.value)}
        />
      </div>

      <QueryTable
        columns={columns}
        getRowId={(row) => row.id}
        query={query}
        list={list}
        emptyMessage="Không có tài khoản nào khớp điều kiện."
      />

      {dialog?.action === 'tao' && <TaiKhoanFormDialog onClose={close} />}
      {dialog && dialog.action !== 'tao' && (
        <TaiKhoanDialog action={dialog.action} taiKhoan={dialog.taiKhoan} onClose={close} />
      )}
    </div>
  );
}
