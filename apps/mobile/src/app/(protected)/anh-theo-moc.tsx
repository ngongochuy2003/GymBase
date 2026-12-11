import { useLocalSearchParams } from 'expo-router';
import { AnhTheoMocScreen } from '@/features/lo-trinh';

export default function AnhTheoMocRoute() {
  const { id, hocVienId } = useLocalSearchParams<{ id?: string; hocVienId?: string }>();
  return <AnhTheoMocScreen id={id} hocVienId={hocVienId} />;
}
