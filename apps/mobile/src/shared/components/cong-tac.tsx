import { Switch } from 'react-native';
import { useTheme } from '../theme/theme';

export interface CongTacProps {
  /** Tên đọc cho trình đọc màn hình. */
  nhan: string;
  bat: boolean;
  onDoi(bat: boolean): void;
  disabled?: boolean;
}

/** Công tắc bật/tắt dùng chung; núm luôn sáng để nổi trên rãnh ở cả hai chế độ sáng, tối. */
export function CongTac({ nhan, bat, onDoi, disabled }: CongTacProps) {
  const { colors, isDark } = useTheme();
  return (
    <Switch
      accessibilityLabel={nhan}
      value={bat}
      onValueChange={onDoi}
      disabled={disabled}
      trackColor={{ false: colors.border, true: colors.primary }}
      thumbColor={isDark ? colors.text : colors.surface}
    />
  );
}
