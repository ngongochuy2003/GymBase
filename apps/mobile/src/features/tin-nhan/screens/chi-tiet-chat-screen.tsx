import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { Alert, KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/font-text';
import { FlatList } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, LoadingState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { useTheme } from '@/shared/theme/theme';
import {
  useGuiTinNhan,
  useHoiThoai,
  useIdHoiThoaiMoi,
  useTaiTinCu,
  useTinDangGui,
  useTinNhanActions,
  useTinNhanTrongHoiThoai,
  useTuDongDaDoc,
} from '../hooks/use-tin-nhan';
import { thuTuCuoi, tinDaXemCuoi } from '../logic/dong-bo-tin';
import type { TinDangGui, TinNhan } from '../types';

type Props = {
  cuocTroChuyenId?: string;
  nguoiNhanId?: string;
};

function formatGio(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

type DongChat =
  | { loai: 'tin'; tin: TinNhan }
  | { loai: 'dang_gui'; tin: TinDangGui };

const TIN_THU_HOI = 'Tin nhắn đã được thu hồi';

function BongBongTinNhan({
  dong,
  doiPhuongTen,
  doiPhuongAnhId,
  trangThaiCuoi,
  onThuHoi,
  onGuiLai,
}: {
  dong: DongChat;
  doiPhuongTen?: string;
  doiPhuongAnhId?: string | null;
  /** Dòng trạng thái dưới tin cuối của tôi, hoặc tin đã xem cuối. */
  trangThaiCuoi?: string;
  onThuHoi: (tin: TinNhan) => void;
  onGuiLai: () => void;
}) {
  if (dong.loai === 'dang_gui') {
    const loi = dong.tin.trang_thai === 'loi';
    return (
      <View className="max-w-[78%] items-end gap-1 self-end">
        <View className={`rounded-2xl bg-primary px-3.5 py-2.5 ${loi ? 'opacity-60' : 'opacity-80'}`}>
          <Text className="text-sm leading-5 text-primary-foreground">{dong.tin.noi_dung}</Text>
        </View>
        {loi ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Gửi lại" onPress={onGuiLai}>
            <Text className="px-1 text-[11px] text-destructive">Gửi lỗi. Bấm để gửi lại</Text>
          </Pressable>
        ) : (
          <Text className="px-1 text-[11px] text-muted-foreground">Đang gửi...</Text>
        )}
      </View>
    );
  }

  const item = dong.tin;
  if (item.la_cua_toi) {
    return (
      <View className="max-w-[78%] items-end gap-1 self-end">
        <Pressable
          disabled={item.da_xoa}
          onLongPress={() => onThuHoi(item)}
          accessibilityHint={item.da_xoa ? undefined : 'Giữ để thu hồi tin nhắn'}
          className={
            item.da_xoa
              ? 'rounded-2xl border border-border bg-card px-3.5 py-2.5'
              : 'rounded-2xl bg-primary px-3.5 py-2.5'
          }
        >
          <Text
            className={
              item.da_xoa
                ? 'text-sm italic leading-5 text-muted-foreground'
                : 'text-sm leading-5 text-primary-foreground'
            }
          >
            {item.da_xoa ? TIN_THU_HOI : item.noi_dung}
          </Text>
        </Pressable>
        {trangThaiCuoi ? (
          <Text className="px-1 text-[11px] text-muted-foreground">{trangThaiCuoi}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View className="max-w-[82%] flex-row items-end gap-2 self-start">
      <UserAvatar
        fileId={doiPhuongAnhId}
        ten={doiPhuongTen}
        sizeClassName="h-7 w-7"
        textClassName="text-xs font-bold text-secondary-foreground"
      />
      <View className="rounded-2xl border border-border bg-card px-3.5 py-2.5">
        <Text
          className={
            item.da_xoa
              ? 'text-sm italic leading-5 text-muted-foreground'
              : 'text-sm leading-5 text-card-foreground'
          }
        >
          {item.da_xoa ? TIN_THU_HOI : item.noi_dung}
        </Text>
      </View>
    </View>
  );
}

export function ChiTietChatScreen({ cuocTroChuyenId, nguoiNhanId }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const [noiDung, setNoiDung] = useState('');
  // Khóa hàng đợi gửi giữ nguyên suốt vòng đời màn, kể cả khi tin đầu tạo ra hội thoại.
  const khoa = cuocTroChuyenId ?? `moi:${nguoiNhanId ?? ''}`;
  const idMoiTao = useIdHoiThoaiMoi(khoa);
  const activeId = cuocTroChuyenId ?? idMoiTao;

  const { data: hoiThoai, isLoading: loadingHoiThoai } = useHoiThoai(activeId);
  const { data: tinNhans, isLoading: loadingTinNhan } = useTinNhanTrongHoiThoai(activeId);
  const { taiTinCu } = useTaiTinCu(activeId);
  const dangGui = useTinDangGui(khoa);
  const guiTin = useGuiTinNhan(khoa);
  const actions = useTinNhanActions();

  const danhSachTin = useMemo(() => tinNhans ?? [], [tinNhans]);
  useTuDongDaDoc(
    activeId,
    thuTuCuoi(danhSachTin.filter((t) => !t.la_cua_toi && !t.da_xoa)),
  );

  const dangCho = hoiThoai?.trang_thai_hoi_thoai === 'dang_cho';
  const biTuChoi = hoiThoai?.trang_thai_hoi_thoai === 'tu_choi';
  const biChan = hoiThoai?.bi_chan ?? false;
  const laNguoiKhoiTao = hoiThoai?.la_nguoi_khoi_tao ?? true;
  const daGuiTinCho = dangCho && laNguoiKhoiTao && danhSachTin.length + dangGui.length >= 1;
  const khoaNhap = biChan || biTuChoi || (dangCho && !laNguoiKhoiTao) || daGuiTinCho;
  const choPhepMedia =
    !dangCho && !biChan && !biTuChoi && hoiThoai?.trang_thai_hoi_thoai === 'da_chap_nhan';

  const handleGui = () => {
    const text = noiDung.trim();
    if (!text || khoaNhap) return;
    setNoiDung('');
    guiTin.gui(
      activeId ? { cuoc_tro_chuyen_id: activeId } : { nguoi_nhan_id: nguoiNhanId },
      text,
    );
  };

  const handleThuHoi = (tin: TinNhan) => {
    Alert.alert('Thu hồi tin nhắn', 'Mọi người trong cuộc trò chuyện sẽ thấy tin này đã được thu hồi.', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Thu hồi',
        style: 'destructive',
        onPress: () =>
          actions.thuHoi.mutate(tin.id, {
            onError: () => Alert.alert('Không thể thu hồi', 'Vui lòng thử lại sau.'),
          }),
      },
    ]);
  };

  const moHoSoDoiPhuong = () => {
    const targetId = hoiThoai?.doi_phuong_id ?? nguoiNhanId;
    if (!targetId) return;
    router.push({
      pathname: '/ho-so',
      params: { taiKhoanId: targetId },
    } as unknown as Href);
  };

  // Danh sách đảo ngược (mới nhất ở đáy): tin đang gửi nằm dưới cùng, rồi tới tin mới nhất.
  const dongChat = useMemo<DongChat[]>(
    () => [
      ...[...dangGui].reverse().map((tin) => ({ loai: 'dang_gui' as const, tin })),
      ...[...danhSachTin].reverse().map((tin) => ({ loai: 'tin' as const, tin })),
    ],
    [dangGui, danhSachTin],
  );
  const tinMoiNhatCuaToi = [...danhSachTin].reverse().find((t) => t.la_cua_toi && !t.da_xoa);
  const tinDaXem = tinDaXemCuoi(danhSachTin, hoiThoai?.doi_phuong_doc_den);
  // "Đã xem" ở tin cuối mà đối phương đã xem; tin mới hơn chưa xem thì dưới nó là "Đã gửi".
  const trangThaiCuaTin = (id: string): string | undefined => {
    if (dangGui.length > 0) return undefined;
    if (id === tinDaXem?.id) return `Đã xem ${formatGio(hoiThoai?.doi_phuong_doc_den ?? '')}`;
    if (id === tinMoiNhatCuaToi?.id) return 'Đã gửi';
    return undefined;
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      {/* Header giống Figma */}
      <View className="flex-row items-center gap-2.5 border-b border-border bg-card px-3 py-2.5">
        <Pressable
          hitSlop={8}
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>

        <Pressable onPress={moHoSoDoiPhuong} className="flex-1 flex-row items-center gap-2.5">
          <UserAvatar
            fileId={hoiThoai?.doi_phuong_anh_id}
            ten={hoiThoai?.doi_phuong_ten}
            sizeClassName="h-10 w-10"
          />
          <View className="flex-1">
            <Text className="text-base font-bold text-card-foreground" numberOfLines={1}>
              {hoiThoai?.doi_phuong_ten ?? 'Cuộc trò chuyện'}
            </Text>
            <View className="flex-row items-center gap-1">
              <View className="h-2 w-2 rounded-full bg-primary" />
              <Text className="text-xs text-muted-foreground">
                {dangCho ? 'Tin nhắn chờ' : 'Đang hoạt động'}
              </Text>
            </View>
          </View>
        </Pressable>

        <View className="flex-row items-center gap-1">
          <Pressable
            hitSlop={8}
            onPress={() => Alert.alert('Gọi thoại', 'Tính năng gọi thoại sẽ sớm ra mắt.')}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="call-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => Alert.alert('Gọi video', 'Tính năng gọi video sẽ sớm ra mắt.')}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="videocam-outline" size={21} color={colors.text} />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={moHoSoDoiPhuong}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="information-circle-outline" size={21} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {dangCho && !laNguoiKhoiTao && activeId ? (
        <View className="gap-2 border-b border-border bg-card px-4 py-3">
          <Text className="text-xs text-muted-foreground">
            Người này chưa là bạn bè. Chấp nhận để trò chuyện trực tiếp và gửi ảnh/video.
          </Text>
          <View className="flex-row gap-2">
            <Pressable
              disabled={actions.chapNhan.isPending}
              onPress={() => actions.chapNhan.mutate(activeId)}
              className="flex-1 items-center rounded-xl bg-primary py-2"
            >
              <Text className="text-xs font-semibold text-primary-foreground">Chấp nhận</Text>
            </Pressable>
            <Pressable
              disabled={actions.tuChoi.isPending}
              onPress={() => actions.tuChoi.mutate(activeId)}
              className="flex-1 items-center rounded-xl border border-border bg-secondary py-2"
            >
              <Text className="text-xs font-semibold text-secondary-foreground">Từ chối</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {daGuiTinCho ? (
        <View className="border-b border-border bg-secondary px-4 py-2.5">
          <Text className="text-xs text-secondary-foreground">
            Bạn đã gửi tin nhắn chờ. Chờ đối phương chấp nhận để tiếp tục nhắn tin hoặc gửi
            ảnh/video.
          </Text>
        </View>
      ) : null}

      {biChan ? (
        <View className="border-b border-border bg-secondary px-4 py-2.5">
          <Text className="text-xs text-destructive">
            Không thể liên hệ do có tài khoản đã chặn.
          </Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View className="flex-1">
          {(loadingHoiThoai && Boolean(activeId)) || loadingTinNhan ? (
            <View className="flex-1 px-4 pt-4">
              <LoadingState />
            </View>
          ) : (
            <FlatList
              data={dongChat}
              inverted
              keyExtractor={(dong) =>
                dong.loai === 'tin' ? dong.tin.id : `dang-gui-${dong.tin.ma_tin_nhan_client}`
              }
              contentContainerClassName="gap-2.5 p-4"
              onEndReached={() => void taiTinCu()}
              onEndReachedThreshold={0.5}
              renderItem={({ item }) => (
                <BongBongTinNhan
                  dong={item}
                  doiPhuongTen={hoiThoai?.doi_phuong_ten}
                  doiPhuongAnhId={hoiThoai?.doi_phuong_anh_id}
                  trangThaiCuoi={item.loai === 'tin' ? trangThaiCuaTin(item.tin.id) : undefined}
                  onThuHoi={handleThuHoi}
                  onGuiLai={guiTin.guiLai}
                />
              )}
              ListEmptyComponent={
                // Danh sách đảo ngược nên lật lại phần trống cho đúng chiều.
                <View className="-scale-y-100">
                  <EmptyState message="Hãy gửi tin nhắn đầu tiên để bắt đầu trò chuyện." />
                </View>
              }
            />
          )}
        </View>

        {/* Thanh nhập tin nhắn giống Figma */}
        <View className="flex-row items-center gap-1.5 border-t border-border bg-card px-2.5 py-2.5">
          <Pressable
            disabled={!choPhepMedia}
            onPress={() =>
              Alert.alert('Đính kèm', 'Tính năng đính kèm sẽ mở khi hội thoại được chấp nhận.')
            }
            className={`h-8 w-8 items-center justify-center rounded-full ${
              choPhepMedia ? '' : 'opacity-40'
            }`}
          >
            <Ionicons name="add-circle" size={24} color={colors.primary} />
          </Pressable>
          <Pressable
            disabled={!choPhepMedia}
            onPress={() =>
              Alert.alert('Máy ảnh', 'Tính năng chụp ảnh gửi tin nhắn sẽ sớm được cập nhật.')
            }
            className={`h-8 w-8 items-center justify-center rounded-full ${
              choPhepMedia ? '' : 'opacity-40'
            }`}
          >
            <Ionicons name="camera-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            disabled={!choPhepMedia}
            onPress={() =>
              Alert.alert('Thư viện ảnh', 'Tính năng gửi ảnh/video sẽ mở khi hội thoại được chấp nhận.')
            }
            className={`h-8 w-8 items-center justify-center rounded-full ${
              choPhepMedia ? '' : 'opacity-40'
            }`}
          >
            <Ionicons name="image-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            disabled={!choPhepMedia}
            onPress={() => Alert.alert('Ghi âm', 'Tính năng tin nhắn thoại sẽ sớm ra mắt.')}
            className={`h-8 w-8 items-center justify-center rounded-full ${
              choPhepMedia ? '' : 'opacity-40'
            }`}
          >
            <Ionicons name="mic-outline" size={20} color={colors.text} />
          </Pressable>

          <View className="flex-1 flex-row items-center rounded-full border border-border bg-background px-3 py-1.5">
            <TextInput
              editable={!khoaNhap}
              value={noiDung}
              onChangeText={setNoiDung}
              placeholder={
                biChan
                  ? 'Không thể nhắn tin'
                  : daGuiTinCho
                    ? 'Đang chờ chấp nhận...'
                    : 'Nhắn tin'
              }
              placeholderTextColor={colors.muted}
              className="flex-1 text-sm text-foreground"
              multiline
            />
            <Ionicons name="happy-outline" size={20} color={colors.muted} />
          </View>

          <Pressable
            disabled={khoaNhap || !noiDung.trim()}
            onPress={handleGui}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons
              name="send"
              size={19}
              color={khoaNhap || !noiDung.trim() ? colors.muted : colors.primary}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
