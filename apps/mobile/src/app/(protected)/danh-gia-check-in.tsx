import { useLocalSearchParams } from 'expo-router';
import { DanhGiaCheckInScreen } from '@/features/lo-trinh';

export default function DanhGiaCheckInRoute() {
  const { checkInId, tuDuyetNhanh } = useLocalSearchParams<{
    checkInId?: string;
    tuDuyetNhanh?: string;
  }>();
  return <DanhGiaCheckInScreen checkInId={checkInId} tuDuyetNhanh={tuDuyetNhanh === '1'} />;
}
