import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { FlatList } from '@/components/ui/scroll';
import { TextInput } from '@/components/ui/font-text';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';
import { useBanBe } from '../../hooks/use-ban-be';
import type { NguoiLoTrinh } from '../../types';
import { AnhDaiDien } from '../anh-nguoi';
import { HopKiem } from './thanh-phan-form';

export interface ChonHocVienProps {
  /** Chính người đang tạo lộ trình, hiện thành dòng "Tôi". */
  toi: NguoiLoTrinh;
  /** false: chưa biết người này có phải PT đã xác minh không. */
  daBietQuyen: boolean;
  /** Không kiểm tra được quyền. */
  loiQuyen: boolean;
  onThuLaiQuyen(): void;
  daChon: readonly NguoiLoTrinh[];
  onDoi(daChon: NguoiLoTrinh[]): void;
  coLoi?: boolean;
}

const LOP_O =
  'min-h-[52px] flex-row items-center gap-2 rounded-xl border bg-background px-2 py-1.5';

/** Màu cho prop không nhận class. */
function useMau() {
  const { colorScheme } = useColorScheme();
  return palette[colorScheme === 'dark' ? 'dark' : 'light'];
}

/** Câu báo lỗi kèm nút "Thử lại". */
function LoiThuLai({ loi, onThuLai }: { loi: string; onThuLai(): void }) {
  return (
    <>
      <Text accessibilityRole="alert" className="px-1 text-sm text-destructive">
        {loi}
      </Text>
      <Button variant="outline" shape="pill" accessibilityLabel="Thử lại" onPress={onThuLai}>
        <Text>Thử lại</Text>
      </Button>
    </>
  );
}

/** Chip người đã chọn, có nút bỏ chọn. */
function ChipNguoi({ nguoi, onBo }: { nguoi: NguoiLoTrinh; onBo(): void }) {
  const colors = useMau();
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-secondary py-1 pl-1 pr-2">
      <AnhDaiDien uri={nguoi.anh} ten={nguoi.ten} className="h-7 w-7" />
      <Text className="text-sm font-bold text-foreground">{nguoi.ten}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Bỏ ${nguoi.ten}`}
        hitSlop={8}
        onPress={onBo}
      >
        <Icon name="close" size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

function DongNguoi({
  nguoi,
  phu,
  chon,
  khoa,
  onBat,
}: {
  nguoi: NguoiLoTrinh;
  phu?: string;
  chon: boolean;
  khoa: boolean;
  onBat(): void;
}) {
  // Chặn trong hàm thay vì prop `disabled`: dòng bị khóa vẫn phải nhận chạm, không để chạm lọt ra lớp nền.
  const bat = () => {
    if (!khoa) onBat();
  };
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={nguoi.ten}
      accessibilityState={{ checked: chon, disabled: khoa }}
      onPress={bat}
      className={cn(
        'min-h-14 flex-row items-center gap-3 border-b border-border py-2',
        khoa && 'opacity-50',
      )}
    >
      <AnhDaiDien uri={nguoi.anh} ten={nguoi.ten} className="h-10 w-10" />
      <View className="flex-1">
        <Text className="text-base text-foreground">{nguoi.ten}</Text>
        {phu ? <Text className="text-sm text-muted-foreground">{phu}</Text> : null}
      </View>
      <HopKiem chon={chon} onDoi={bat} nhan={`Chọn ${nguoi.ten}`} />
    </Pressable>
  );
}

/**
 * Bảng chọn: dòng "Tôi" ở đầu rồi tới bạn bè, tải dần và tìm theo tên. "Tôi" và bạn bè loại trừ nhau, vì lộ trình tự
 * duyệt không trộn với lộ trình cần PT duyệt.
 */
function BangChon({
  toi,
  daChon,
  onDoi,
  onDong,
}: Pick<ChonHocVienProps, 'toi' | 'daChon' | 'onDoi'> & { onDong(): void }) {
  const colors = useMau();
  const [tuKhoa, setTuKhoa] = useState('');
  const { banBe, dangTim, isPending, isError, thuLai, taiThem } = useBanBe(tuKhoa);

  const daCo = (id: string) => daChon.some((n) => n.id === id);
  const chonToi = daCo(toi.id);
  const chonBan = daChon.some((n) => n.id !== toi.id);
  const bat = (nguoi: NguoiLoTrinh) =>
    onDoi(daCo(nguoi.id) ? daChon.filter((n) => n.id !== nguoi.id) : [...daChon, nguoi]);

  const cuoiDanhSach = () => {
    if (isError) {
      return (
        <View className="items-center gap-2 py-4">
          <LoiThuLai loi="Không tải được danh sách bạn bè." onThuLai={thuLai} />
        </View>
      );
    }
    const thongBao = isPending
      ? 'Đang tải…'
      : banBe.length > 0
        ? null
        : dangTim
          ? 'Không tìm thấy bạn bè nào.'
          : 'Bạn chưa có bạn bè nào.';
    return thongBao ? (
      <Text className="py-4 text-center text-sm text-muted-foreground">{thongBao}</Text>
    ) : null;
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onDong}>
      <KeyboardAvoider className="flex-1">
        <Pressable
          accessibilityLabel="Đóng"
          onPress={onDong}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="max-h-[75%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <Text className="text-lg font-bold text-foreground">Học viên tham gia</Text>
            <Text className="pb-2 text-sm text-muted-foreground">
              Chỉ hiện người đã kết bạn với bạn. Chọn một người cho lộ trình đơn, nhiều người cho lộ
              trình nhóm.
            </Text>
            <TextInput
              accessibilityLabel="Tìm bạn theo tên"
              value={tuKhoa}
              onChangeText={setTuKhoa}
              placeholder="Tìm theo tên"
              placeholderTextColor={colors.muted}
              className="rounded-xl border border-border bg-background px-3 py-2 text-base text-foreground"
            />
            <FlatList
              testID="danh-sach-ban-be"
              data={banBe}
              keyExtractor={(n) => n.id}
              keyboardShouldPersistTaps="handled"
              onEndReached={taiThem}
              onEndReachedThreshold={0.5}
              ListHeaderComponent={
                <DongNguoi nguoi={toi} chon={chonToi} khoa={chonBan} onBat={() => bat(toi)} />
              }
              renderItem={({ item }) => (
                <DongNguoi
                  nguoi={item}
                  phu={item.tenNguoiDung ? `@${item.tenNguoiDung}` : undefined}
                  chon={daCo(item.id)}
                  khoa={chonToi}
                  onBat={() => bat(item)}
                />
              )}
              ListFooterComponent={cuoiDanhSach() ?? undefined}
            />
            <Button
              shape="pill"
              accessibilityLabel="Xong"
              onPress={onDong}
              className="mt-4 min-h-0 border-0 px-0 py-3"
            >
              <Text>Xong{daChon.length > 0 ? ` (${daChon.length})` : ''}</Text>
            </Button>
          </Pressable>
        </Pressable>
      </KeyboardAvoider>
    </Modal>
  );
}

/**
 * Ô "Học viên tham gia" của PT đã xác minh: người đã chọn hiện dạng chip có nút xóa, bấm ô để mở bảng chọn. Người khác
 * không thấy ô này vì chỉ tạo được lộ trình cho chính mình.
 */
export function ChonHocVien({
  toi,
  daBietQuyen,
  loiQuyen,
  onThuLaiQuyen,
  daChon,
  onDoi,
  coLoi = false,
}: ChonHocVienProps) {
  const colors = useMau();
  const [mo, setMo] = useState(false);
  const vien = coLoi ? 'border-destructive' : 'border-border';

  if (!daBietQuyen) {
    return (
      <View className={cn(LOP_O, vien)}>
        {loiQuyen ? (
          <View className="flex-1 flex-row items-center justify-between gap-2">
            <LoiThuLai loi="Không kiểm tra được quyền của bạn." onThuLai={onThuLaiQuyen} />
          </View>
        ) : (
          <Text className="px-1 text-base text-muted-foreground">Đang tải…</Text>
        )}
      </View>
    );
  }

  return (
    <>
      {/* Cả ô bấm được; trình đọc màn hình dùng nút bên trong. */}
      <Pressable
        testID="o-chon-hoc-vien"
        accessible={false}
        onPress={() => setMo(true)}
        className={cn(LOP_O, vien)}
      >
        <View className="flex-1 flex-row flex-wrap gap-1.5">
          {daChon.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chọn học viên tham gia"
              onPress={() => setMo(true)}
            >
              <Text className="px-1 py-1.5 text-base text-muted-foreground">Chọn học viên</Text>
            </Pressable>
          ) : (
            daChon.map((n) => (
              <ChipNguoi
                key={n.id}
                nguoi={n}
                onBo={() => onDoi(daChon.filter((d) => d.id !== n.id))}
              />
            ))
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Chọn học viên tham gia"
          hitSlop={8}
          onPress={() => setMo(true)}
        >
          <Icon name="chevron-down" size={18} color={colors.muted} />
        </Pressable>
      </Pressable>

      {mo ? <BangChon toi={toi} daChon={daChon} onDoi={onDoi} onDong={() => setMo(false)} /> : null}
    </>
  );
}
