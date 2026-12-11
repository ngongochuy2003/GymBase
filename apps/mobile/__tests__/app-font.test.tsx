import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/ui/font-text';

const kieu = (chu: string) => StyleSheet.flatten(screen.getByText(chu).props.style);

test('đổi độ đậm trong style thành đúng tệp font', async () => {
  await render(
    <>
      <Text>thường</Text>
      <Text style={{ fontWeight: '700' }}>đậm</Text>
      <Text style={{ fontWeight: 'bold', fontStyle: 'italic' }}>nghiêng</Text>
      <Text style={{ fontFamily: 'monospace' }}>mono</Text>
    </>,
  );
  expect(kieu('thường').fontFamily).toBe('BeVietnamPro_400Regular');
  expect(kieu('đậm').fontFamily).toBe('BeVietnamPro_700Bold');
  expect(kieu('đậm').fontWeight).toBeUndefined();
  expect(kieu('nghiêng').fontFamily).toBe('BeVietnamPro_700Bold_Italic');
  expect(kieu('mono').fontFamily).toBe('monospace');
});

test('chữ lồng không khai độ đậm thì thừa kế chữ cha', async () => {
  await render(
    <Text style={{ fontWeight: '600' }}>
      cha <Text style={{ color: 'red' }}>con</Text>
    </Text>,
  );
  expect(kieu('con').fontFamily).toBeUndefined();
});
