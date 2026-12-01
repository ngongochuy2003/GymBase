import { useLocalSearchParams } from 'expo-router';
import { ChiTietCheckInBuoiTapScreen } from '@/features/lo-trinh';

export default function ChiTietCheckInBuoiTapRoute() {
  const { checkInId } = useLocalSearchParams<{ checkInId?: string }>();
  return <ChiTietCheckInBuoiTapScreen checkInId={checkInId} />;
}
