import { cssInterop } from 'nativewind';
import { createContext, useContext, type ComponentProps, type ComponentRef } from 'react';
import { Text as RNText, TextInput as RNTextInput } from 'react-native';
import { withAppFont } from '@/shared/theme/fonts';

const TrongChu = createContext(false);

function FontText({ style, ...props }: ComponentProps<typeof RNText>) {
  const long = useContext(TrongChu);
  return (
    <TrongChu.Provider value>
      <RNText {...props} style={withAppFont(style, long)} />
    </TrongChu.Provider>
  );
}

function FontTextInput({ style, ...props }: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...props} style={withAppFont(style)} />;
}

// NativeWind đổi `className` thành `style` trước khi vào component, nên `font-bold` cũng được đổi sang đúng tệp font.
cssInterop(FontText, { className: 'style' });
cssInterop(FontTextInput, { className: 'style' });

/** `Text` và `TextInput` dùng font của app. Mọi chỗ trong `src` import từ đây thay vì từ `react-native`. */
export const Text = FontText as unknown as typeof RNText;
// eslint-disable-next-line @typescript-eslint/no-redeclare -- cùng tên cho giá trị và kiểu, như bản của react-native.
export type Text = ComponentRef<typeof RNText>;
export const TextInput = FontTextInput as unknown as typeof RNTextInput;
// eslint-disable-next-line @typescript-eslint/no-redeclare -- cùng tên cho giá trị và kiểu, như bản của react-native.
export type TextInput = ComponentRef<typeof RNTextInput>;
