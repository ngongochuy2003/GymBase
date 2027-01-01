import { Link } from 'expo-router';
import { Text } from '@/components/ui/font-text';
import { AppText, Screen } from '@/shared/components/ui';
export default function NotFound() {
  return (
    <Screen>
      <AppText title>Không tìm thấy màn hình</AppText>
      <Link href="/" replace asChild>
        <Text accessibilityRole="link" className="py-3 text-base font-semibold text-primary">
          Về trang chính
        </Text>
      </Link>
    </Screen>
  );
}
