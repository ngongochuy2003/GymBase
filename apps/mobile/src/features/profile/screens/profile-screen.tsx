import { useSession } from '@/core/auth/session';
import { MainTabBar } from '@/shared/components/main-tab-bar';
import { LoadingState, Screen } from '@/shared/components/ui';
import { HoSoNguoiDungScreen } from './ho-so-nguoi-dung-screen';

export function ProfileScreen() {
  const { user } = useSession();

  if (!user?.id) {
    return (
      <Screen>
        <LoadingState />
        <MainTabBar activeId="profile" />
      </Screen>
    );
  }

  return <HoSoNguoiDungScreen taiKhoanId={user.id} isRootTab />;
}
