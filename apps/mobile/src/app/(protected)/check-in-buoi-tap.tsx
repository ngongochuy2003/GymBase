import { useLocalSearchParams } from 'expo-router';
import { CheckInBuoiTapScreen } from '@/features/lo-trinh';

export default function CheckInBuoiTapRoute() {
  const { loTrinhId, nhiemVuId, checkInId } = useLocalSearchParams<{
    loTrinhId?: string;
    nhiemVuId?: string;
    checkInId?: string;
  }>();
  return <CheckInBuoiTapScreen loTrinhId={loTrinhId} nhiemVuId={nhiemVuId} checkInId={checkInId} />;
}
