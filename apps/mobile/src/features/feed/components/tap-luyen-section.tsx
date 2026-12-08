import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { Image, Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { useTheme } from '@/shared/theme/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

type MucTieuItem = {
  id: string;
  label: string;
  icon: IoniconName;
};

type ChuongTrinhMau = {
  id: string;
  mucTieuId: string;
  mucTieuLabel: string;
  ten: string;
  capDo: string;
  thoiLuong: string;
  tanSuat: string;
  anhUrl: string;
  moTa: string;
  lichMau: string[];
};

// TODO(TAP_LUYEN): thay thế seed ảnh và chương trình tập bằng API thư viện chương trình tập luyện.
const BANNER_TAP_LUYEN =
  'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=800&q=80';

const MUC_TIEU_ITEMS: MucTieuItem[] = [
  { id: 'tang_co', label: 'Tăng cơ', icon: 'barbell-outline' },
  { id: 'giam_mo', label: 'Giảm mỡ', icon: 'flame-outline' },
  { id: 'giu_dang', label: 'Giữ dáng', icon: 'body-outline' },
  { id: 'tang_can', label: 'Tăng cân', icon: 'scale-outline' },
  { id: 'suc_ben', label: 'Sức bền', icon: 'walk-outline' },
];

const CHUONG_TRINH_SEED: ChuongTrinhMau[] = [
  {
    id: 'ct-1',
    mucTieuId: 'tang_co',
    mucTieuLabel: 'Tăng cơ',
    ten: 'Tăng cơ toàn thân - 4 tuần',
    capDo: 'Cơ bản',
    thoiLuong: '4 tuần',
    tanSuat: '4 buổi/tuần',
    anhUrl:
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80',
    moTa: 'Giáo án tập trung vào các bài compound (Squat, Bench Press, Row, Overhead Press) giúp xây dựng nền tảng sức mạnh và phát triển cơ bắp đồng đều.',
    lichMau: [
      'Thứ 2: Thân trên (Ngực, Vai, Tay sau)',
      'Thứ 3: Thân dưới (Đùi trước, Đùi sau, Bắp chân)',
      'Thứ 5: Kéo (Lưng, Tay trước, Cơ lõi)',
      'Thứ 7: Toàn thân & Phục hồi chủ động',
    ],
  },
  {
    id: 'ct-2',
    mucTieuId: 'giam_mo',
    mucTieuLabel: 'Giảm mỡ',
    ten: 'Đốt mỡ hiệu quả - 6 tuần',
    capDo: 'Trung bình',
    thoiLuong: '6 tuần',
    tanSuat: '5 buổi/tuần',
    anhUrl:
      'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=800&q=80',
    moTa: 'Kết hợp tập kháng lực cường độ vừa và HIIT giúp tối ưu tiêu hao năng lượng mà vẫn giữ được khối lượng cơ nạc.',
    lichMau: [
      'Thứ 2: Full Body + HIIT 15 phút',
      'Thứ 3: Cardio LISS + Core',
      'Thứ 4: Thân trên + Circuit',
      'Thứ 6: Thân dưới + HIIT',
      'Thứ 7: Cardio nhịp độ ổn định 40 phút',
    ],
  },
  {
    id: 'ct-3',
    mucTieuId: 'giu_dang',
    mucTieuLabel: 'Giữ dáng',
    ten: 'Body săn chắc - 3 tuần',
    capDo: 'Cơ bản',
    thoiLuong: '3 tuần',
    tanSuat: '3 buổi/tuần',
    anhUrl:
      'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80',
    moTa: 'Lịch tập nhẹ nhàng, cân bằng cho người bận rộn muốn duy trì vóc dáng săn chắc và cải thiện tư thế.',
    lichMau: [
      'Thứ 2: Thân trên & Core',
      'Thứ 4: Mông đùi & Thăng bằng',
      'Thứ 6: Toàn thân & Giãn cơ',
    ],
  },
  {
    id: 'ct-4',
    mucTieuId: 'tang_can',
    mucTieuLabel: 'Tăng cân',
    ten: 'Tăng cân lành mạnh - 5 tuần',
    capDo: 'Cơ bản',
    thoiLuong: '5 tuần',
    tanSuat: '4 buổi/tuần',
    anhUrl:
      'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=800&q=80',
    moTa: 'Phù hợp cho người gầy muốn tăng cân kết hợp tăng cơ nạc, hạn chế tích mỡ thừa.',
    lichMau: [
      'Thứ 2: Ngực & Tay sau',
      'Thứ 3: Lưng & Tay trước',
      'Thứ 5: Chân & Vai',
      'Thứ 7: Toàn thân cơ bản',
    ],
  },
  {
    id: 'ct-5',
    mucTieuId: 'suc_ben',
    mucTieuLabel: 'Sức bền',
    ten: 'Chạy bộ & Sức bền - 4 tuần',
    capDo: 'Trung bình',
    thoiLuong: '4 tuần',
    tanSuat: '4 buổi/tuần',
    anhUrl:
      'https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&q=80',
    moTa: 'Nâng cao sức bền tim mạch (VO2 max) và sức chịu đựng cơ bắp cho người mới chạy bộ hoặc chơi thể thao.',
    lichMau: [
      'Thứ 2: Chạy nhẹ 30 phút (Zone 2)',
      'Thứ 4: Interval 400m x 6',
      'Thứ 6: Bổ trợ chân & Core',
      'Chủ nhật: Chạy dài cuối tuần 45–60 phút',
    ],
  },
];

export function TapLuyenSection() {
  const router = useRouter();
  const { colors } = useTheme();
  const [mucTieuChon, setMucTieuChon] = useState<string | null>(null);
  const [daLuuIds, setDaLuuIds] = useState<Record<string, boolean>>({});
  const [chiTiet, setChiTiet] = useState<ChuongTrinhMau | null>(null);

  const danhSach = useMemo(() => {
    if (!mucTieuChon) return CHUONG_TRINH_SEED;
    return CHUONG_TRINH_SEED.filter((x) => x.mucTieuId === mucTieuChon);
  }, [mucTieuChon]);

  const toggleLuu = (id: string) => {
    setDaLuuIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <View className="gap-5 px-4 pb-8 pt-2">
      {/* Banner hero */}
      <View className="relative overflow-hidden rounded-2xl bg-primary-dark">
        <Image
          source={{ uri: BANNER_TAP_LUYEN }}
          resizeMode="cover"
          className="absolute inset-0 h-full w-full"
        />
        <View className="bg-black/55 p-4">
          <View className="max-w-[78%] gap-1.5">
            <Text className="text-xl font-bold leading-6 text-primary-foreground">
              Kế hoạch tập luyện{'\n'}cá nhân hóa
            </Text>
            <Text className="text-xs text-primary-foreground/85">
              Theo mục tiêu • Theo cấp độ • Có lịch trình
            </Text>
            <Pressable
              onPress={() => router.navigate('/route' as Href)}
              className="mt-2 self-start flex-row items-center gap-1.5 rounded-full bg-card px-4 py-2"
            >
              <Text className="text-xs font-bold text-card-foreground">Bắt đầu ngay</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.text} />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Mục tiêu của bạn */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-foreground">Mục tiêu của bạn</Text>
          <Pressable
            onPress={() => setMucTieuChon(null)}
            className="flex-row items-center gap-0.5"
          >
            <Text className="text-xs font-medium text-muted-foreground">Xem tất cả</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.muted} />
          </Pressable>
        </View>

        <View className="flex-row gap-2">
          {MUC_TIEU_ITEMS.map((item) => {
            const active = mucTieuChon === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setMucTieuChon(active ? null : item.id)}
                className={`flex-1 items-center gap-1.5 rounded-2xl border py-2.5 ${
                  active ? 'border-primary bg-primary/10' : 'border-border bg-card'
                }`}
              >
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={active ? colors.primary : colors.text}
                />
                <Text
                  className={`text-[11px] font-semibold ${
                    active ? 'text-primary' : 'text-card-foreground'
                  }`}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Chương trình gợi ý */}
      <View className="gap-2.5">
        <Text className="text-base font-bold text-foreground">Chương trình gợi ý</Text>

        <View className="gap-3">
          {danhSach.map((ct) => {
            const saved = Boolean(daLuuIds[ct.id]);
            return (
              <Pressable
                key={ct.id}
                onPress={() => setChiTiet(ct)}
                className="flex-row items-start gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <Image
                  source={{ uri: ct.anhUrl }}
                  resizeMode="cover"
                  className="h-20 w-28 rounded-xl bg-secondary"
                />

                <View className="flex-1 gap-1">
                  <View className="self-start rounded-full bg-primary px-2.5 py-0.5">
                    <Text className="text-[11px] font-bold text-primary-foreground">
                      {ct.mucTieuLabel}
                    </Text>
                  </View>

                  <Text className="text-sm font-bold text-card-foreground" numberOfLines={2}>
                    {ct.ten}
                  </Text>

                  <View className="flex-row items-center gap-1">
                    <Ionicons name="stats-chart-outline" size={12} color={colors.muted} />
                    <Text className="text-xs text-muted-foreground">Cấp độ: {ct.capDo}</Text>
                  </View>

                  <View className="flex-row items-center gap-1">
                    <Ionicons name="calendar-outline" size={12} color={colors.muted} />
                    <Text className="text-xs text-muted-foreground">
                      {ct.thoiLuong} • {ct.tanSuat}
                    </Text>
                  </View>
                </View>

                <Pressable
                  hitSlop={8}
                  accessibilityLabel="Lưu chương trình"
                  onPress={() => toggleLuu(ct.id)}
                  className="p-1"
                >
                  <Ionicons
                    name={saved ? 'bookmark' : 'bookmark-outline'}
                    size={18}
                    color={saved ? colors.primary : colors.muted}
                  />
                </Pressable>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Modal chi tiết chương trình mẫu */}
      <Modal
        visible={chiTiet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setChiTiet(null)}
      >
        <Pressable
          onPress={() => setChiTiet(null)}
          className="flex-1 justify-end bg-black/45"
        >
          <Pressable className="max-h-[75%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            {chiTiet ? (
              <ScrollView contentContainerClassName="gap-3">
                <View className="flex-row items-center justify-between">
                  <View className="rounded-full bg-primary px-3 py-1">
                    <Text className="text-xs font-bold text-primary-foreground">
                      {chiTiet.mucTieuLabel}
                    </Text>
                  </View>
                  <Pressable onPress={() => setChiTiet(null)}>
                    <Ionicons name="close" size={22} color={colors.text} />
                  </Pressable>
                </View>

                <Image
                  source={{ uri: chiTiet.anhUrl }}
                  resizeMode="cover"
                  className="h-40 w-full rounded-2xl bg-secondary"
                />

                <Text className="text-lg font-bold text-foreground">{chiTiet.ten}</Text>
                <Text className="text-xs text-muted-foreground">
                  Cấp độ: {chiTiet.capDo} • {chiTiet.thoiLuong} • {chiTiet.tanSuat}
                </Text>
                <Text className="text-sm leading-5 text-foreground">{chiTiet.moTa}</Text>

                <View className="gap-2 rounded-2xl border border-border bg-card p-3.5">
                  <Text className="text-sm font-bold text-card-foreground">
                    Lịch tập tham khảo
                  </Text>
                  {chiTiet.lichMau.map((buoi) => (
                    <View key={buoi} className="flex-row items-center gap-2">
                      <Ionicons name="checkmark-circle-outline" size={16} color={colors.primary} />
                      <Text className="flex-1 text-xs text-card-foreground">{buoi}</Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  onPress={() => {
                    setChiTiet(null);
                    router.navigate('/route' as Href);
                  }}
                  className="mt-1 items-center rounded-xl bg-primary py-3"
                >
                  <Text className="text-sm font-semibold text-primary-foreground">
                    Mở Lộ trình tập luyện
                  </Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
