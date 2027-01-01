import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Linking, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { env } from '@/core/config/env';
import { useSession } from '@/core/auth/session';
import { profileApi } from '@/features/profile';
import { moMan } from '@/shared/navigation';
import { MainTabBar } from '@/shared/components/main-tab-bar';
import { UserAvatar } from '@/shared/components/user-avatar';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { DongCongTac, DongMuc, NhomMuc } from '../components/nhom-muc';

/** Màn mở từ tab "Cá nhân": lối vào trang cá nhân, lối tắt, cài đặt và đăng xuất. */
export function MenuScreen() {
  const router = useRouter();
  const { user, signOut } = useSession();
  const { colors, isDark, toggle } = useTheme();
  const taiKhoanId = user?.id ?? '';
  const { data: hoSo } = useQuery({
    queryKey: ['ho-so-cong-khai', taiKhoanId],
    queryFn: () => profileApi.getCongKhai(taiKhoanId),
    enabled: Boolean(taiKhoanId),
  });
  const ten = hoSo?.ten_hien_thi ?? user?.ho_ten ?? '';

  // Cho công tắc trượt xong rồi mới đổi theme: đổi ngay thì cả màn vẽ lại cùng lúc và làm công tắc bị giật.
  const [choDoi, setChoDoi] = useState<boolean | null>(null);
  const hen = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hen.current), []);
  const doiCheDoToi = (bat: boolean) => {
    clearTimeout(hen.current);
    setChoDoi(bat);
    hen.current = setTimeout(() => {
      if (bat !== isDark) toggle();
      setChoDoi(null);
    }, 200);
  };

  const mo = (href: string) => moMan(router, href as Href);
  const moLienKet = (url: string) => {
    void Linking.openURL(url).catch(() => Alert.alert('Không mở được liên kết', url));
  };
  // Mạng chậm thì đăng xuất mất vài giây: báo đang chạy và không cho bấm chồng.
  const [dangDangXuat, setDangDangXuat] = useState(false);
  const hoiDangXuat = () => {
    Alert.alert('Đăng xuất', 'Bạn muốn đăng xuất khỏi GymBase?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => {
          setDangDangXuat(true);
          void signOut()
            .catch(() => {
              /* Phiên đã bị thu hồi */
            })
            .finally(() => setDangDangXuat(false));
        },
      },
    ]);
  };

  const loiTat = [
    {
      icon: 'followers',
      nhan: 'Bạn bè',
      href: `/danh-sach-ket-noi?tab=ban-be&taiKhoanId=${taiKhoanId}`,
    },
    { icon: 'search', nhan: 'Tìm PT', href: '/tim-pt' },
    { icon: 'calendar', nhan: 'Lịch tập', href: '/lich-tap' },
    { icon: 'bookmark', nhan: 'Đã lưu', href: '/da-luu' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <Text accessibilityRole="header" className="px-4 py-2 text-2xl font-bold text-foreground">
        Menu
      </Text>
      <ScrollView className="flex-1" contentContainerClassName="gap-5 p-4 pt-2 pb-8">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Xem trang cá nhân của bạn"
          onPress={() => mo('/ho-so')}
          className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <UserAvatar fileId={hoSo?.anh_dai_dien_tep_tin_id} ten={ten} sizeClassName="h-14 w-14" />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-lg font-bold text-foreground">
              {ten}
            </Text>
            <Text className="text-sm text-muted-foreground">Xem trang cá nhân của bạn</Text>
          </View>
          <Icon name="chevron-right" size={20} color={colors.muted} />
        </Pressable>

        <View className="flex-row gap-3">
          {loiTat.map((m) => (
            <Pressable
              key={m.nhan}
              accessibilityRole="button"
              accessibilityLabel={m.nhan}
              onPress={() => mo(m.href)}
              className="flex-1 items-center gap-2 rounded-2xl border border-border bg-card py-4"
            >
              <Icon name={m.icon} size={24} color={colors.primary} />
              <Text className="text-sm font-medium text-foreground">{m.nhan}</Text>
            </Pressable>
          ))}
        </View>

        <NhomMuc tieuDe="Cài đặt và quyền riêng tư" thuGonDuoc>
          <DongMuc icon="edit" nhan="Chỉnh sửa hồ sơ" onPress={() => mo('/chinh-sua-ho-so')} />
          <DongMuc icon="lock" nhan="Đổi mật khẩu" onPress={() => mo('/doi-mat-khau')} />
          <DongMuc icon="bell" nhan="Cài đặt thông báo" onPress={() => mo('/cai-dat-thong-bao')} />
          <DongMuc icon="ban" nhan="Tài khoản đã chặn" onPress={() => mo('/da-chan')} />
          <DongCongTac icon="moon" nhan="Chế độ tối" bat={choDoi ?? isDark} onDoi={doiCheDoToi} />
        </NhomMuc>

        <NhomMuc tieuDe="Trợ giúp và hỗ trợ" thuGonDuoc>
          <DongMuc
            icon="document"
            nhan="Điều khoản sử dụng"
            linkNgoai
            onPress={() => moLienKet(env.termsUrl)}
          />
          <DongMuc
            icon="shield"
            nhan="Chính sách quyền riêng tư"
            linkNgoai
            onPress={() => moLienKet(env.privacyUrl)}
          />
          <DongMuc
            icon="followers"
            nhan="Tiêu chuẩn cộng đồng"
            linkNgoai
            onPress={() => moLienKet(env.communityUrl)}
          />
          <DongMuc
            icon="mail"
            nhan="Liên hệ hỗ trợ"
            linkNgoai
            onPress={() => moLienKet(`mailto:${env.supportEmail}`)}
          />
          <DongMuc icon="user-remove" nhan="Xóa tài khoản" onPress={() => mo('/xoa-tai-khoan')} />
        </NhomMuc>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đăng xuất"
          accessibilityState={{ disabled: dangDangXuat, busy: dangDangXuat }}
          disabled={dangDangXuat}
          onPress={hoiDangXuat}
          className="min-h-[52px] items-center justify-center rounded-2xl border border-border bg-card"
        >
          {dangDangXuat ? (
            <ActivityIndicator color={colors.muted} />
          ) : (
            <Text className="text-base font-semibold text-destructive">Đăng xuất</Text>
          )}
        </Pressable>
      </ScrollView>
      <MainTabBar activeId="profile" />
    </SafeAreaView>
  );
}
