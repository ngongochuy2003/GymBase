import { useLocalSearchParams } from 'expo-router';
import { useSession } from '@/core/auth/session';
import { HoSoNguoiDungScreen } from '@/features/profile';

export default function HoSoRoute() {
  const { user } = useSession();
  const params = useLocalSearchParams<{ taiKhoanId?: string }>();
  const taiKhoanId = params.taiKhoanId ?? user?.id ?? '';

  return <HoSoNguoiDungScreen taiKhoanId={taiKhoanId} />;
}
