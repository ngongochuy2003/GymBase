import { useLocalSearchParams } from 'expo-router';
import { ThongTinChatScreen } from '@/features/tin-nhan/screens/thong-tin-chat-screen';

export default function ThongTinChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ThongTinChatScreen cuocTroChuyenId={id} />;
}
