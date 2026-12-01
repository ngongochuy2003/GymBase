import { useLocalSearchParams } from 'expo-router';
import { DanhGiaCheckInScreen } from '@/features/lo-trinh';

export default function DanhGiaCheckInRoute() {
  const { checkInId } = useLocalSearchParams<{ checkInId?: string }>();
  return <DanhGiaCheckInScreen checkInId={checkInId} />;
}
