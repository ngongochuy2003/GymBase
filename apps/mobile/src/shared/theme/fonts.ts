import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_400Regular_Italic } from '@expo-google-fonts/be-vietnam-pro/400Regular_Italic';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { BeVietnamPro_700Bold_Italic } from '@expo-google-fonts/be-vietnam-pro/700Bold_Italic';
import { BeVietnamPro_800ExtraBold } from '@expo-google-fonts/be-vietnam-pro/800ExtraBold';
import { Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

/** Các tệp font cần nạp lúc mở app; tên khóa chính là `fontFamily`. */
export const APP_FONTS = {
  BeVietnamPro_400Regular,
  BeVietnamPro_400Regular_Italic,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  BeVietnamPro_700Bold_Italic,
  BeVietnamPro_800ExtraBold,
};

type FontName = keyof typeof APP_FONTS;

function fontName(weight: number, italic: boolean): FontName {
  if (italic)
    return weight >= 600 ? 'BeVietnamPro_700Bold_Italic' : 'BeVietnamPro_400Regular_Italic';
  if (weight >= 800) return 'BeVietnamPro_800ExtraBold';
  if (weight >= 700) return 'BeVietnamPro_700Bold';
  if (weight >= 600) return 'BeVietnamPro_600SemiBold';
  if (weight >= 500) return 'BeVietnamPro_500Medium';
  return 'BeVietnamPro_400Regular';
}

/**
 * Đổi `fontWeight` và `fontStyle` trong style thành `fontFamily` của font app: với font nhúng, React Native không tự chọn đúng
 * tệp theo độ đậm. Style đã chỉ định `fontFamily` (ví dụ chữ mono) thì giữ nguyên. `long` là chữ nằm trong một chữ khác:
 * không tự khai độ đậm hay nghiêng thì để thừa kế từ chữ cha.
 */
export function withAppFont(style: StyleProp<TextStyle>, long = false): StyleProp<TextStyle> {
  // Trên web, style của NativeWind chỉ mang tên lớp CSS nên không gộp được; web giữ font mặc định.
  if (Platform.OS === 'web') return style;
  const { fontWeight, fontStyle, ...rest } = StyleSheet.flatten(style) ?? {};
  if (rest.fontFamily || (long && fontWeight === undefined && fontStyle === undefined)) {
    return style;
  }
  const weight = fontWeight === 'bold' ? 700 : Number(fontWeight) || 400;
  return { ...rest, fontFamily: fontName(weight, fontStyle === 'italic') };
}
