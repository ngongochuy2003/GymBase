import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { TextField } from '@/shared/components/ui';
import type { BuoiLichTapDto } from '../../api/lo-trinh-api';
import type { DichDoiBuoi } from '../../hooks/use-doi-buoi-tap';
import { loiGioDoiBuoi, gioKetThuc } from '../../utils/doi-buoi';
import { congNgay } from '../../utils/ngay';
import { ChonGio } from '../form/chon-gio';
import { ChonNgay } from '../form/chon-ngay';

/** Tờ phủ chọn ngày, giờ và thời lượng mới cho một buổi tập; ngày chọn từ ngày mai, giờ nhảy 15 phút. */
export function BangDoiBuoi({
  buoi,
  homNay,
  dangDoi,
  onDoi,
  onDong,
}: {
  /** Buổi cần dời; `null` thì đóng. */
  buoi: BuoiLichTapDto | null;
  homNay: string;
  dangDoi: boolean;
  onDoi(dich: DichDoiBuoi): void;
  onDong(): void;
}) {
  return (
    <Modal visible={buoi !== null} transparent animationType="slide" onRequestClose={onDong}>
      {buoi ? (
        <NoiDung
          key={buoi.dong_id}
          buoi={buoi}
          homNay={homNay}
          dangDoi={dangDoi}
          onDoi={onDoi}
          onDong={onDong}
        />
      ) : null}
    </Modal>
  );
}

function NoiDung({
  buoi,
  homNay,
  dangDoi,
  onDoi,
  onDong,
}: {
  buoi: BuoiLichTapDto;
  homNay: string;
  dangDoi: boolean;
  onDoi(dich: DichDoiBuoi): void;
  onDong(): void;
}) {
  const [ngay, setNgay] = useState(buoi.ngay);
  const [gio, setGio] = useState(buoi.gio_bat_dau);
  const [chuThoiLuong, setChuThoiLuong] = useState(String(buoi.thoi_luong_phut));
  const thoiLuong = Number(chuThoiLuong);
  const loi = loiGioDoiBuoi(gio, thoiLuong);
  const doiThoiLuong = thoiLuong !== buoi.thoi_luong_phut;
  const khongDoi = ngay === buoi.ngay && gio === buoi.gio_bat_dau && !doiThoiLuong;
  return (
    <KeyboardAvoider className="flex-1">
      <Pressable
        accessibilityLabel="Đóng"
        onPress={onDong}
        className="flex-1 justify-end bg-black/45"
      >
        <Pressable
          accessibilityLabel="Dời buổi tập"
          className="gap-4 rounded-t-3xl border border-border bg-card p-5"
        >
          <Text accessibilityRole="header" className="text-base font-bold text-card-foreground">
            {`Dời buổi ${buoi.ten_buoi}`}
          </Text>
          <ChonNgay
            label="Ngày mới"
            value={ngay}
            toiThieu={congNgay(homNay, 1)}
            onChange={setNgay}
          />
          <View className="flex-row items-center gap-3">
            <ChonGio gio={gio} tieuDe="Giờ mới" buocPhut={15} onDoi={setGio} />
            <Text variant="muted">{`đến ${gioKetThuc(gio, thoiLuong)}`}</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <Text className="flex-1 text-base">Thời lượng</Text>
            <View className="w-20">
              <TextField
                hideLabel
                label="Thời lượng buổi tập (phút)"
                keyboardType="number-pad"
                value={chuThoiLuong}
                onChangeText={(chu) => setChuThoiLuong(chu.replace(/\D/g, '').slice(0, 3))}
                containerClassName="h-11 px-3"
              />
            </View>
            <Text variant="muted" className="text-base">
              phút
            </Text>
          </View>
          {loi ? <Text className="text-sm text-destructive">{loi}</Text> : null}
          <View className="flex-row gap-3">
            <Button variant="outline" className="flex-1" accessibilityLabel="Hủy" onPress={onDong}>
              <Text>Hủy</Text>
            </Button>
            <Button
              className="flex-1"
              accessibilityLabel="Dời buổi"
              disabled={dangDoi || loi !== null || khongDoi}
              onPress={() =>
                onDoi({ ngay, gio, ...(doiThoiLuong ? { thoiLuongPhut: thoiLuong } : {}) })
              }
            >
              <Text>Dời</Text>
            </Button>
          </View>
        </Pressable>
      </Pressable>
    </KeyboardAvoider>
  );
}
