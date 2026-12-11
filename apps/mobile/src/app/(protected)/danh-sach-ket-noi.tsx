import { useLocalSearchParams } from 'expo-router';
import { DanhSachKetNoiScreen, type TabKetNoi } from '@/features/ket-noi';

export default function DanhSachKetNoiRoute() {
  const params = useLocalSearchParams<{ tab?: string; taiKhoanId?: string }>();
  const tab: TabKetNoi =
    params.tab === 'dang-theo-doi' || params.tab === 'nguoi-theo-doi'
      ? params.tab
      : 'ban-be';

  return <DanhSachKetNoiScreen initialTab={tab} taiKhoanId={params.taiKhoanId} />;
}
