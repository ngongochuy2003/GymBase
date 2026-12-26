import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { ReasonDialog } from './reason-dialog';

function setup(onConfirm: (reason: string) => Promise<unknown>) {
  const onClose = vi.fn();
  render(
    <ReasonDialog
      title="Khóa tài khoản"
      description="Người này bị đăng xuất."
      confirmLabel="Khóa"
      suggestions={['Đăng nội dung vi phạm']}
      onClose={onClose}
      onConfirm={onConfirm}
    />,
  );
  return onClose;
}

const confirm = () => userEvent.click(screen.getByRole('button', { name: 'Khóa' }));

describe('ReasonDialog', () => {
  it('bắt buộc nhập lý do', async () => {
    const onConfirm = vi.fn();
    setup(onConfirm);

    await confirm();

    expect(screen.getByText('Nhập lý do.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('điền nhanh bằng gợi ý, xong thì đóng', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = setup(onConfirm);

    await userEvent.click(screen.getByRole('button', { name: 'Đăng nội dung vi phạm' }));
    await confirm();

    expect(onConfirm).toHaveBeenCalledWith('Đăng nội dung vi phạm');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('lỗi từ API: hiện câu lỗi và giữ chữ đã nhập', async () => {
    const onClose = setup(vi.fn().mockRejectedValue(new ApiError('Tài khoản đã bị khóa.', 422)));

    await userEvent.type(screen.getByLabelText(/Lý do/), 'Spam');
    await confirm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Tài khoản đã bị khóa.');
    expect(screen.getByLabelText(/Lý do/)).toHaveValue('Spam');
    expect(onClose).not.toHaveBeenCalled();
  });
});
