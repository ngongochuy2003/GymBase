import { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useColorScheme } from 'nativewind';
import { Pressable } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { palette } from '@/shared/theme/palette';
import { dinhDangThoiLuong } from '../logic/thoi-luong';

/** Dừng tin thoại đang phát, để mỗi lúc chỉ có một tin phát tiếng. */
let dungTinDangPhat: (() => void) | undefined;

/** Bong bóng tin thoại: bấm để phát hoặc tạm dừng, hiện thời lượng (đang phát thì hiện chỗ đang nghe). */
export function TinThoai({ uri, onGiu }: { uri?: string; onGiu?: () => void }) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const mayPhat = useAudioPlayer(uri ?? null);
  const { playing, currentTime, duration } = useAudioPlayerStatus(mayPhat);

  useEffect(() => {
    if (!playing) return;
    const dung = () => mayPhat.pause();
    dungTinDangPhat?.();
    dungTinDangPhat = dung;
    return () => {
      if (dungTinDangPhat === dung) dungTinDangPhat = undefined;
    };
  }, [playing, mayPhat]);

  const bam = () => {
    if (playing) {
      mayPhat.pause();
      return;
    }
    // Đã nghe hết thì phát lại từ đầu.
    if (duration > 0 && currentTime >= duration) void mayPhat.seekTo(0);
    mayPhat.play();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={playing ? 'Tạm dừng tin thoại' : 'Phát tin thoại'}
      onPress={bam}
      onLongPress={onGiu}
      className="flex-row items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-2.5"
    >
      <Ionicons name={playing ? 'pause' : 'play'} size={18} color={colors.primary} />
      <Ionicons name="mic-outline" size={16} color={colors.muted} />
      <Text className="text-sm text-card-foreground">
        {dinhDangThoiLuong(playing || currentTime > 0 ? currentTime : duration)}
      </Text>
    </Pressable>
  );
}
