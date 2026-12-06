import { useLocalSearchParams } from 'expo-router';
import { CheckInBuoiTapScreen } from '@/features/lo-trinh';

export default function CheckInBuoiTapRoute() {
  const { loTrinhId, nhiemVuId, checkInId, chiXem } = useLocalSearchParams<{
    loTrinhId?: string;
    nhiemVuId?: string;
    checkInId?: string;
    chiXem?: string;
  }>();
  return (
    <CheckInBuoiTapScreen
      loTrinhId={loTrinhId}
      nhiemVuId={nhiemVuId}
      checkInId={checkInId}
      chiXem={chiXem}
    />
  );
}
