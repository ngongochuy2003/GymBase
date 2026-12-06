import { useLocalSearchParams } from 'expo-router';
import { CheckInBuaAnScreen } from '@/features/lo-trinh';

export default function CheckInBuaAnRoute() {
  const { loTrinhId, nhiemVuId, checkInId, chiXem } = useLocalSearchParams<{
    loTrinhId?: string;
    nhiemVuId?: string;
    checkInId?: string;
    chiXem?: string;
  }>();
  return (
    <CheckInBuaAnScreen
      loTrinhId={loTrinhId}
      nhiemVuId={nhiemVuId}
      checkInId={checkInId}
      chiXem={chiXem}
    />
  );
}
