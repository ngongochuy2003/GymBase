import { useLocalSearchParams } from 'expo-router';
import { TepChatScreen } from '@/features/tin-nhan/screens/tep-chat-screen';

export default function TepChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TepChatScreen cuocTroChuyenId={id} />;
}
