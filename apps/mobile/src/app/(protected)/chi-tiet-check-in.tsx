import { useLocalSearchParams } from 'expo-router';
import { ChiTietCheckInBuaAnScreen } from '@/features/lo-trinh';

export default function ChiTietCheckInRoute() {
  const { checkInId } = useLocalSearchParams<{ checkInId?: string }>();
  return <ChiTietCheckInBuaAnScreen checkInId={checkInId} />;
}
