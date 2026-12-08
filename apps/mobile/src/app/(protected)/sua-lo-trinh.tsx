import { useLocalSearchParams } from 'expo-router';
import { SuaKeHoachScreen } from '@/features/lo-trinh';

export default function SuaLoTrinhRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <SuaKeHoachScreen id={id} />;
}
