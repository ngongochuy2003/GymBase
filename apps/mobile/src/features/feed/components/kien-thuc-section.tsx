import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image, Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { useTheme } from '@/shared/theme/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

type DanhMucKienThuc = {
  id: string;
  label: string;
  icon: IoniconName;
};

type BaiVietKienThuc = {
  id: string;
  danhMucId: string;
  danhMucLabel: string;
  mucTieuId: string;
  tieuDe: string;
  luotXem: string;
  anhUrl: string;
  noiDung: string;
};

// TODO(KIEN_THUC): thay thế seed ảnh và bài viết kiến thức bằng API chuyên mục kiến thức.
const BANNER_KIEN_THUC =
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=800&q=80';

const DANH_MUC_ITEMS: DanhMucKienThuc[] = [
  { id: 'tap_luyen', label: 'Tập luyện', icon: 'barbell-outline' },
  { id: 'dinh_duong', label: 'Dinh dưỡng', icon: 'nutrition-outline' },
  { id: 'phuc_hoi', label: 'Phục hồi', icon: 'fitness-outline' },
  { id: 'suc_khoe', label: 'Sức khỏe', icon: 'heart-outline' },
  { id: 'kien_thuc_pt', label: 'Kiến thức PT', icon: 'school-outline' },
];

const CHU_DE_MUC_TIEU: { id: string; label: string; anhUrl: string }[] = [
  {
    id: 'tang_co',
    label: 'Tăng cơ',
    anhUrl:
      'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'giam_mo',
    label: 'Giảm mỡ',
    anhUrl:
      'https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'giu_dang',
    label: 'Giữ dáng',
    anhUrl:
      'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'tang_can',
    label: 'Tăng cân',
    anhUrl:
      'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=800&q=80',
  },
];

const BAI_VIET_SEED: BaiVietKienThuc[] = [
  {
    id: 'kt-1',
    danhMucId: 'dinh_duong',
    danhMucLabel: 'Dinh dưỡng',
    mucTieuId: 'giam_mo',
    tieuDe: 'Cách tính calo và xây dựng chế độ ăn phù hợp',
    luotXem: '12.4K',
    anhUrl:
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
    noiDung:
      'Để xây dựng chế độ ăn khoa học, trước hết cần xác định TDEE (tổng năng lượng tiêu hao hàng ngày). Nếu muốn giảm mỡ, hãy tạo mức thâm hụt nhẹ 300–500 kcal/ngày và đảm bảo lượng đạm từ 1.6–2.2g/kg trọng lượng cơ thể để bảo vệ khối cơ.',
  },
  {
    id: 'kt-2',
    danhMucId: 'tap_luyen',
    danhMucLabel: 'Tập luyện',
    mucTieuId: 'tang_co',
    tieuDe: 'Các nhóm cơ cơ bản và lịch tập hiệu quả cho người mới',
    luotXem: '9.8K',
    anhUrl:
      'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=800&q=80',
    noiDung:
      'Người mới nên ưu tiên lịch Full Body 3 buổi/tuần hoặc Upper/Lower 4 buổi/tuần. Mỗi nhóm cơ lớn cần 10–14 hiệp hiệu quả mỗi tuần, tập trung kiểm soát kỹ thuật trước khi tăng mức tạ (progressive overload).',
  },
  {
    id: 'kt-3',
    danhMucId: 'phuc_hoi',
    danhMucLabel: 'Phục hồi',
    mucTieuId: 'giu_dang',
    tieuDe: 'Giấc ngủ và phục hồi – Yếu tố quyết định kết quả tập luyện',
    luotXem: '6.1K',
    anhUrl:
      'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?auto=format&fit=crop&w=800&q=80',
    noiDung:
      'Cơ bắp không phát triển trong phòng tập mà phát triển khi bạn nghỉ ngơi. Ngủ đủ 7–9 tiếng mỗi đêm giúp tối ưu hormone tăng trưởng, giảm cortisol và cải thiện hiệu suất cho buổi tập tiếp theo.',
  },
  {
    id: 'kt-4',
    danhMucId: 'suc_khoe',
    danhMucLabel: 'Sức khỏe',
    mucTieuId: 'tang_can',
    tieuDe: 'Bù nước và điện giải đúng cách khi tập cường độ cao',
    luotXem: '4.3K',
    anhUrl:
      'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=800&q=80',
    noiDung:
      'Mất nước chỉ 2% trọng lượng cơ thể có thể làm giảm đáng kể sức mạnh và sự tập trung. Hãy uống đều đặn trước, trong và sau buổi tập, bổ sung thêm natri và kali nếu tập kéo dài trên 60 phút.',
  },
  {
    id: 'kt-5',
    danhMucId: 'kien_thuc_pt',
    danhMucLabel: 'Kiến thức PT',
    mucTieuId: 'tang_co',
    tieuDe: 'Nguyên tắc đánh giá thể trạng và thiết kế giáo án cá nhân',
    luotXem: '3.7K',
    anhUrl:
      'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=800&q=80',
    noiDung:
      'Một giáo án tốt luôn bắt đầu từ việc đánh giá biên độ khớp, thói quen sinh hoạt, tiền sử chấn thương và mục tiêu thực tế của học viên trước khi chọn bài tập và khối lượng vận động.',
  },
];

export function KienThucSection() {
  const { colors } = useTheme();
  const [danhMucChon, setDanhMucChon] = useState<string | null>(null);
  const [mucTieuChon, setMucTieuChon] = useState<string | null>(null);
  const [daLuuIds, setDaLuuIds] = useState<Record<string, boolean>>({});
  const [baiDangDoc, setBaiDangDoc] = useState<BaiVietKienThuc | null>(null);

  const danhSach = useMemo(() => {
    return BAI_VIET_SEED.filter((bv) => {
      if (danhMucChon && bv.danhMucId !== danhMucChon) return false;
      if (mucTieuChon && bv.mucTieuId !== mucTieuChon) return false;
      return true;
    });
  }, [danhMucChon, mucTieuChon]);

  const toggleLuu = (id: string) => {
    setDaLuuIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <View className="gap-5 px-4 pb-8 pt-2">
      {/* Banner hero */}
      <View className="relative overflow-hidden rounded-2xl bg-primary-dark">
        <Image
          source={{ uri: BANNER_KIEN_THUC }}
          resizeMode="cover"
          className="absolute inset-0 h-full w-full"
        />
        <View className="bg-black/55 p-4">
          <View className="max-w-[82%] gap-1.5">
            <View className="self-start rounded-full bg-card/20 px-2.5 py-0.5">
              <Text className="text-[11px] font-semibold text-primary-foreground">
                Kiến thức GYM
              </Text>
            </View>
            <Text className="text-xl font-bold leading-6 text-primary-foreground">
              Tổng hợp kiến thức{'\n'}đúng & khoa học
            </Text>
            <Text className="text-xs text-primary-foreground/85">
              Tập luyện • Dinh dưỡng • Phục hồi • Sức khỏe
            </Text>
          </View>
        </View>
      </View>

      {/* 5 ô danh mục */}
      <View className="flex-row gap-2">
        {DANH_MUC_ITEMS.map((item) => {
          const active = danhMucChon === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setDanhMucChon(active ? null : item.id)}
              className={`flex-1 items-center gap-1.5 rounded-2xl border py-2.5 ${
                active ? 'border-primary bg-primary/10' : 'border-border bg-card'
              }`}
            >
              <Ionicons
                name={item.icon}
                size={21}
                color={active ? colors.primary : colors.text}
              />
              <Text
                className={`text-center text-[10px] font-semibold ${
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

      {/* Bài viết nổi bật */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-foreground">Bài viết nổi bật</Text>
          <Pressable
            onPress={() => {
              setDanhMucChon(null);
              setMucTieuChon(null);
            }}
            className="flex-row items-center gap-0.5"
          >
            <Text className="text-xs font-medium text-muted-foreground">Xem tất cả</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.muted} />
          </Pressable>
        </View>

        <View className="gap-3">
          {danhSach.map((bv) => {
            const saved = Boolean(daLuuIds[bv.id]);
            return (
              <Pressable
                key={bv.id}
                onPress={() => setBaiDangDoc(bv)}
                className="flex-row items-start gap-3 rounded-2xl border border-border bg-card p-3"
              >
                <Image
                  source={{ uri: bv.anhUrl }}
                  resizeMode="cover"
                  className="h-20 w-28 rounded-xl bg-secondary"
                />

                <View className="flex-1 justify-between gap-2">
                  <Text className="text-sm font-bold leading-5 text-card-foreground" numberOfLines={2}>
                    {bv.tieuDe}
                  </Text>

                  <View className="flex-row items-center gap-2.5">
                    <View className="rounded-full bg-primary/15 px-2.5 py-0.5">
                      <Text className="text-[11px] font-semibold text-primary">
                        {bv.danhMucLabel}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1">
                      <Ionicons name="eye-outline" size={13} color={colors.muted} />
                      <Text className="text-xs text-muted-foreground">{bv.luotXem}</Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  hitSlop={8}
                  accessibilityLabel="Lưu bài viết"
                  onPress={() => toggleLuu(bv.id)}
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

      {/* Chủ đề theo mục tiêu */}
      <View className="gap-2.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-foreground">Chủ đề theo mục tiêu</Text>
          <Pressable
            onPress={() => setMucTieuChon(null)}
            className="flex-row items-center gap-0.5"
          >
            <Text className="text-xs font-medium text-muted-foreground">Xem tất cả</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.muted} />
          </Pressable>
        </View>

        <View className="flex-row gap-2.5">
          {CHU_DE_MUC_TIEU.map((cd) => {
            const active = mucTieuChon === cd.id;
            return (
              <Pressable
                key={cd.id}
                onPress={() => setMucTieuChon(active ? null : cd.id)}
                className={`relative h-28 flex-1 justify-end overflow-hidden rounded-2xl border p-2 ${
                  active ? 'border-primary' : 'border-border'
                }`}
              >
                <Image
                  source={{ uri: cd.anhUrl }}
                  resizeMode="cover"
                  className="absolute inset-0 h-full w-full"
                />
                <View className="w-full items-center rounded-full bg-card/95 py-1">
                  <Text
                    className={`text-[11px] font-bold ${
                      active ? 'text-primary' : 'text-card-foreground'
                    }`}
                    numberOfLines={1}
                  >
                    {cd.label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Modal đọc chi tiết bài viết kiến thức */}
      <Modal
        visible={baiDangDoc !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setBaiDangDoc(null)}
      >
        <Pressable
          onPress={() => setBaiDangDoc(null)}
          className="flex-1 justify-end bg-black/45"
        >
          <Pressable className="max-h-[75%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            {baiDangDoc ? (
              <ScrollView contentContainerClassName="gap-3">
                <View className="flex-row items-center justify-between">
                  <View className="rounded-full bg-primary/15 px-3 py-1">
                    <Text className="text-xs font-bold text-primary">
                      {baiDangDoc.danhMucLabel}
                    </Text>
                  </View>
                  <Pressable onPress={() => setBaiDangDoc(null)}>
                    <Ionicons name="close" size={22} color={colors.text} />
                  </Pressable>
                </View>

                <Image
                  source={{ uri: baiDangDoc.anhUrl }}
                  resizeMode="cover"
                  className="h-40 w-full rounded-2xl bg-secondary"
                />

                <Text className="text-lg font-bold text-foreground">{baiDangDoc.tieuDe}</Text>
                <View className="flex-row items-center gap-1">
                  <Ionicons name="eye-outline" size={14} color={colors.muted} />
                  <Text className="text-xs text-muted-foreground">
                    {baiDangDoc.luotXem} lượt xem
                  </Text>
                </View>
                <Text className="text-sm leading-6 text-foreground">{baiDangDoc.noiDung}</Text>
              </ScrollView>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
