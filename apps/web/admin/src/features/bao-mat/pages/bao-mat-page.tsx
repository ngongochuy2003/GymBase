import { useSession } from '@gymbase/web-shared/auth';
import { PageHeader } from '@gymbase/web-shared/components';
import { Badge, Card } from '@gymbase/web-shared/ui';
import { BatHaiLop } from '../components/bat-hai-lop';
import { TatHaiLop } from '../components/tat-hai-lop';

/** Bảo mật cho tài khoản của chính Admin đang đăng nhập. */
export function BaoMatPage() {
  const { user, reload } = useSession();
  const dangBat = user?.hai_lop_bat ?? false;
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader
        title="Bảo mật"
        description="Thêm một lớp bảo vệ cho tài khoản quản trị của bạn."
      />
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Đăng nhập hai lớp</h2>
          <Badge variant={dangBat ? 'success' : 'neutral'}>
            {dangBat ? 'Đang bật' : 'Chưa bật'}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Khi bật, mỗi lần đăng nhập cần thêm mã 6 số trên điện thoại. Mất điện thoại thì nhờ một
          Admin khác gỡ giúp ở màn Tài khoản.
        </p>
        {dangBat ? <TatHaiLop onXong={reload} /> : <BatHaiLop onXong={reload} />}
      </Card>
    </div>
  );
}
