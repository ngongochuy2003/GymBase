import { useEffect, useRef } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useColorScheme } from 'nativewind';
import { Alert, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { baoThieuQuyen } from '@/shared/quyen/bao-thieu-quyen';
import { palette } from '@/shared/theme/palette';
import { dinhDangThoiLuong } from '../logic/thoi-luong';
import type { TepGui } from '../types';

// Giọng nói chỉ cần một kênh, 64 kbps: giới hạn 10MB đủ cho khoảng 20 phút.
const CHAT_LUONG = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000 };

/** Thay ô nhập khi đang ghi tin thoại: ghi ngay khi hiện ra, rồi gửi hoặc hủy. */
export function ThanhGhiAm({ onGui, onDong }: { onGui: (tep: TepGui) => void; onDong: () => void }) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const mayGhi = useAudioRecorder(CHAT_LUONG);
  const { isRecording, durationMillis } = useAudioRecorderState(mayGhi);
  const dongRef = useRef(onDong);
  useEffect(() => {
    dongRef.current = onDong;
  }, [onDong]);

  useEffect(() => {
    let daDong = false;
    const batDau = async () => {
      const quyen = await requestRecordingPermissionsAsync();
      if (daDong) return;
      if (!quyen.granted) {
        baoThieuQuyen('Không ghi âm được', 'GymBase cần quyền micro để ghi tin nhắn thoại.');
        dongRef.current();
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await mayGhi.prepareToRecordAsync();
      if (!daDong) mayGhi.record();
    };
    batDau().catch(() => {
      Alert.alert('Không ghi âm được', 'Vui lòng thử lại.');
      dongRef.current();
    });
    return () => {
      daDong = true;
      // Trả loa về chế độ phát thường (iOS đang ghi thì phát ra loa trong).
      void setAudioModeAsync({ allowsRecording: false });
    };
  }, [mayGhi]);

  // `isRecording` cập nhật theo nhịp, chậm hơn lần bấm thứ hai: không chặn ở đây thì bấm đôi gửi hai tin giống nhau.
  const dangKetThuc = useRef(false);
  const ketThuc = async (coGui: boolean) => {
    if (dangKetThuc.current) return;
    dangKetThuc.current = true;
    try {
      await mayGhi.stop();
      if (coGui && mayGhi.uri) onGui({ uri: mayGhi.uri, loai: 'ghi_am', mime: 'audio/mp4' });
    } catch {
      if (coGui) Alert.alert('Không gửi được ghi âm', 'Vui lòng ghi lại.');
    }
    onDong();
  };

  return (
    <View className="flex-row items-center gap-3 border-t border-border bg-card px-3 py-2.5">
      <Pressable
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Hủy ghi âm"
        onPress={() => void ketThuc(false)}
        className="h-9 w-9 items-center justify-center rounded-full"
      >
        <Ionicons name="trash-outline" size={20} color={colors.error} />
      </Pressable>
      <View className="flex-1 flex-row items-center gap-2">
        <View className="h-2 w-2 rounded-full bg-destructive" />
        <Text className="text-sm text-foreground">{dinhDangThoiLuong(durationMillis / 1000)}</Text>
        <Text className="text-xs text-muted-foreground">Đang ghi âm</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Gửi ghi âm"
        disabled={!isRecording}
        onPress={() => void ketThuc(true)}
        className="h-9 w-9 items-center justify-center rounded-full"
      >
        <Ionicons name="send" size={19} color={isRecording ? colors.primary : colors.muted} />
      </Pressable>
    </View>
  );
}
