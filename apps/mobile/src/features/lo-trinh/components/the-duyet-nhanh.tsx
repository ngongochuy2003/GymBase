import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { TextField } from '@/shared/components/ui';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import type { CheckInHangCho } from '../types';
import { AnhDaiDien } from './anh-nguoi';
import { KET_QUA_BUOI_TAP } from './check-in-buoi-tap';
import { VienNhan } from './quan-ly/thanh-phan';

const TOI_DA_KY_TU_NHAN_XET = 300;

const KIEU_VIEN = {
  thanh_cong: { nen: 'bg-success/15', chu: 'text-success' },
  canh_bao: { nen: 'bg-warning/15', chu: 'text-warning' },
  loi: { nen: 'bg-destructive/15', chu: 'text-destructive' },
};

/** Một check-in trong màn Duyệt nhanh: người gửi, kết quả, ảnh lớn, ghi chú và hai nút duyệt (N43). */
export function TheDuyetNhanh({
  muc,
  daChon,
  dangGui,
  onChon,
  onDuyet,
  onBoSung,
  onXemAnh,
  onXemChiTiet,
}: {
  muc: CheckInHangCho;
  daChon: boolean;
  /** Đang ghi đánh giá thì khóa hai nút để không gửi hai lần. */
  dangGui: boolean;
  onChon(): void;
  onDuyet(): void;
  /** `phienBan` là bản PT đang xem lúc mở ô nhận xét. */
  onBoSung(nhanXet: string, phienBan: number): void;
  onXemAnh(uri: string): void;
  onXemChiTiet(): void;
}) {
  const { colors } = useTheme();
  const [moNhanXet, setMoNhanXet] = useState(false);
  const [nhanXet, setNhanXet] = useState('');
  const [thieu, setThieu] = useState(false);
  // Phiên bản lúc mở ô nhận xét: học viên sửa trong lúc PT đang gõ thì server chặn (N13).
  const [phienBanMo, setPhienBanMo] = useState<number>();
  const { tenLoTrinh, ketQua: maKetQua, anh, ghiChu } = muc;
  const ten = `${muc.tieuDe} của ${muc.hocVien.ten}`;
  const ketQua =
    maKetQua === 'da_an'
      ? { nhan: 'Đã ăn', kieu: 'thanh_cong' as const }
      : maKetQua === 'bo_bua'
        ? { nhan: 'Bỏ bữa', kieu: 'loi' as const }
        : KET_QUA_BUOI_TAP[maKetQua];

  return (
    <View
      className={cn(
        'gap-3 rounded-2xl border bg-card p-4',
        daChon ? 'border-primary' : 'border-border',
      )}
    >
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: daChon }}
          accessibilityLabel={`Chọn ${ten}`}
          hitSlop={8}
          onPress={onChon}
          className={cn(
            'size-7 items-center justify-center rounded-lg border-2',
            daChon ? 'border-primary bg-primary' : 'border-input',
          )}
        >
          {daChon ? <Icon name="check" size={16} color={colors.onPrimary} /> : null}
        </Pressable>
        <AnhDaiDien uri={muc.hocVien.anh} ten={muc.hocVien.ten} className="size-10" />
        <View className="min-w-0 flex-1">
          <Text className="font-bold" numberOfLines={1}>
            {muc.hocVien.ten}
          </Text>
          <Text variant="muted" className="text-xs" numberOfLines={1}>
            {tenLoTrinh}
          </Text>
        </View>
        <VienNhan nhan={ketQua.nhan} {...KIEU_VIEN[ketQua.kieu]} />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Xem chi tiết ${ten}`}
        onPress={onXemChiTiet}
        className="flex-row items-center gap-2"
      >
        <Icon
          name={muc.loai === 'bua_an' ? 'meal' : 'dumbbell'}
          size={18}
          color={colors.text}
        />
        <Text className="flex-1 text-sm font-medium">
          {muc.tieuDe} • {muc.thoiDiem}
        </Text>
        <Icon name="chevron-right" size={18} color={colors.muted} />
      </Pressable>

      {anh.length > 0 ? (
        <View className="flex-row gap-2">
          {anh.map((uri, i) => (
            <Pressable
              key={uri}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Phóng to ảnh ${i + 1} của ${ten}`}
              onPress={() => onXemAnh(uri)}
              className="aspect-square flex-1"
            >
              <Image
                source={{ uri }}
                resizeMode="cover"
                className="size-full rounded-xl bg-secondary"
              />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text variant="muted" className="text-sm">
          Không gửi ảnh.
        </Text>
      )}

      {ghiChu ? <Text className="text-sm leading-5">{ghiChu}</Text> : null}

      {moNhanXet ? (
        <View className="gap-2">
          <TextField
            hideLabel
            multiline
            label={`Nội dung cần bổ sung cho ${ten}`}
            placeholder="Học viên cần bổ sung gì?"
            value={nhanXet}
            onChangeText={(chu) => {
              setNhanXet(chu);
              setThieu(false);
            }}
            maxLength={TOI_DA_KY_TU_NHAN_XET}
            textAlignVertical="top"
            containerClassName="min-h-[72px]"
          />
          {thieu ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-sm">
              Nhập nội dung cần học viên bổ sung
            </Text>
          ) : null}
        </View>
      ) : null}

      <View className="flex-row gap-2">
        <Button
          variant="outline"
          shape="pill"
          size="sm"
          accessibilityLabel={moNhanXet ? `Gửi yêu cầu bổ sung ${ten}` : `Cần bổ sung ${ten}`}
          disabled={dangGui}
          onPress={() => {
            if (!moNhanXet) {
              setMoNhanXet(true);
              setPhienBanMo(muc.phienBan);
            } else if (!nhanXet.trim()) {
              setThieu(true);
            } else {
              onBoSung(nhanXet.trim(), phienBanMo ?? muc.phienBan);
              // Gửi không được thì lần bấm sau lấy bản đang hiện.
              setPhienBanMo(undefined);
            }
          }}
          className="flex-1"
        >
          <Text>{moNhanXet ? 'Gửi yêu cầu' : 'Cần bổ sung'}</Text>
        </Button>
        <Button
          shape="pill"
          size="sm"
          accessibilityLabel={`Duyệt ${ten}`}
          disabled={dangGui}
          onPress={onDuyet}
          className="flex-1"
        >
          <Text>Duyệt</Text>
        </Button>
      </View>
    </View>
  );
}
