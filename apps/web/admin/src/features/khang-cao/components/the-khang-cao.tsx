import { ConfirmDialog, ReasonDialog } from '@gymbase/web-shared/components';
import { formatDateTime, formatRelative } from '@gymbase/web-shared/lib';
import { Badge, Button, Card } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { useDuyetKhangCao, useTuChoiKhangCao } from '../hooks/use-khang-cao';
import type { KhangCao } from '../types';

const NHAN = {
  cho_duyet: { label: 'Chờ duyệt', badge: 'neutral' },
  chap_nhan: { label: 'Đã mở khóa', badge: 'success' },
  tu_choi: { label: 'Từ chối', badge: 'destructive' },
} as const;

export function TheKhangCao({ khangCao }: { khangCao: KhangCao }) {
  const [viec, setViec] = useState<'duyet' | 'tu-choi' | null>(null);
  const duyet = useDuyetKhangCao();
  const tuChoi = useTuChoiKhangCao();
  const dong = () => setViec(null);

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Link className="font-semibold hover:underline" to={`/tai-khoan/${khangCao.tai_khoan_id}`}>
          {khangCao.ho_ten}
        </Link>
        <span className="text-muted-foreground">{khangCao.email}</span>
        <Badge variant={NHAN[khangCao.trang_thai].badge}>{NHAN[khangCao.trang_thai].label}</Badge>
        <span className="text-muted-foreground sm:ml-auto">
          Gửi {formatRelative(khangCao.ngay_tao)}
        </span>
      </div>
      {khangCao.ly_do_khoa && (
        <p className="text-sm text-muted-foreground">Lý do khóa: {khangCao.ly_do_khoa}</p>
      )}
      <p className="whitespace-pre-wrap break-words text-sm">{khangCao.noi_dung}</p>
      {khangCao.trang_thai === 'cho_duyet' ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setViec('duyet')}>
            Mở khóa
          </Button>
          <Button size="sm" variant="outline" onClick={() => setViec('tu-choi')}>
            Từ chối
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Xử lý lúc {formatDateTime(khangCao.ngay_xu_ly)}
          {khangCao.phan_hoi && `: ${khangCao.phan_hoi}`}
        </p>
      )}
      {viec === 'duyet' && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && dong()}
          title={`Mở khóa ${khangCao.ho_ten}`}
          description="Chấp nhận kháng cáo: người này đăng nhập lại được ngay."
          confirmLabel="Mở khóa"
          onConfirm={async () => {
            await duyet.mutateAsync(khangCao.id);
            toast.success('Đã mở khóa tài khoản.');
          }}
        />
      )}
      {viec === 'tu-choi' && (
        <ReasonDialog
          title={`Từ chối kháng cáo của ${khangCao.ho_ten}`}
          description="Tài khoản vẫn bị khóa. Người này đọc được câu trả lời trên app."
          confirmLabel="Từ chối"
          onClose={dong}
          onConfirm={async (phanHoi) => {
            await tuChoi.mutateAsync({ id: khangCao.id, phan_hoi: phanHoi });
            toast.success('Đã từ chối kháng cáo.');
          }}
        />
      )}
    </Card>
  );
}
