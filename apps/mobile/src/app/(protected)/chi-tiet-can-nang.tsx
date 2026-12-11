import { useLocalSearchParams } from 'expo-router';
import { ChiTietCanNangScreen } from '@/features/lo-trinh';

export default function ChiTietCanNangRoute() {
  const { id, hocVienId } = useLocalSearchParams<{ id?: string; hocVienId?: string }>();
  return <ChiTietCanNangScreen id={id} hocVienId={hocVienId} />;
}
