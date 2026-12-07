import { useLocalSearchParams } from 'expo-router';
import { ChiTietChatScreen } from '@/features/tin-nhan';

export default function ChatRoute() {
  const params = useLocalSearchParams<{ id?: string; nguoiNhanId?: string }>();
  return <ChiTietChatScreen cuocTroChuyenId={params.id} nguoiNhanId={params.nguoiNhanId} />;
}
