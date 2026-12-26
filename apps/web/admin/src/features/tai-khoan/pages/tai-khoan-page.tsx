import { useSession } from '@gymbase/web-shared/auth';
import {
  ConfirmDialog,
  DataTable,
  PageHeader,
  Pagination,
  SearchInput,
} from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { Button, Card, Select } from '@gymbase/web-shared/ui';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DatLaiMatKhauDialog } from '../components/dat-lai-mat-khau-dialog';
import { buildTaiKhoanColumns, type TaiKhoanAction } from '../components/tai-khoan-columns';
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
  const remove = taiKhoanHooks.useRemove();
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

  const xoa = async (taiKhoan: TaiKhoan) => {
    await remove.mutateAsync(taiKhoan.id);
    toast.success('Đã xóa tài khoản.');
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Tài khoản"
        description="Tạo, sửa, khóa và đặt lại mật khẩu cho tài khoản trong hệ thống."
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

      <Card>
        <DataTable
          columns={columns}
          rows={query.data?.data}
          getRowId={(row) => row.id}
          sort={list.params.sort}
          onToggleSort={list.toggleSort}
          isLoading={query.isPending}
          isRefreshing={query.isPlaceholderData}
          error={query.error}
          onRetry={() => void query.refetch()}
          emptyMessage="Không có tài khoản nào khớp điều kiện."
        />
        {query.data && (
          <Pagination
            meta={query.data.meta}
            onPageChange={list.setPage}
            onPageSizeChange={list.setPageSize}
          />
        )}
      </Card>

      {dialog?.action === 'tao' && <TaiKhoanFormDialog onClose={close} />}
      {dialog?.action === 'sua' && (
        <TaiKhoanFormDialog taiKhoan={dialog.taiKhoan} onClose={close} />
      )}
      {dialog?.action === 'dat-lai-mat-khau' && (
        <DatLaiMatKhauDialog taiKhoan={dialog.taiKhoan} onClose={close} />
      )}
      {dialog?.action === 'xoa' && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && close()}
          title="Xóa tài khoản"
          description={`Xóa hẳn tài khoản ${dialog.taiKhoan.ho_ten}? Thao tác này không hoàn tác được. Muốn tạm ngừng thì dùng "Sửa" để khóa tài khoản.`}
          confirmLabel="Xóa"
          destructive
          onConfirm={() => xoa(dialog.taiKhoan)}
        />
      )}
    </div>
  );
}
