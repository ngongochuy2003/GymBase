import { useLocalSearchParams } from 'expo-router';
import { LichSuCheckInScreen } from '@/features/lo-trinh';

export default function LichSuCheckInRoute() {
  const { id, loai, hocVienId } = useLocalSearchParams<{
    id?: string;
    loai?: string;
    hocVienId?: string;
  }>();
  return <LichSuCheckInScreen id={id} loai={loai} hocVienId={hocVienId} />;
}
