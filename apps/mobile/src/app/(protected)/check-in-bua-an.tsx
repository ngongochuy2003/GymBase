import { useLocalSearchParams } from 'expo-router';
import { CheckInBuaAnScreen } from '@/features/lo-trinh';

export default function CheckInBuaAnRoute() {
  const { loTrinhId, nhiemVuId, checkInId } = useLocalSearchParams<{
    loTrinhId?: string;
    nhiemVuId?: string;
    checkInId?: string;
  }>();
  return <CheckInBuaAnScreen loTrinhId={loTrinhId} nhiemVuId={nhiemVuId} checkInId={checkInId} />;
}
