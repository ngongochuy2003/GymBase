import { act, fireEvent } from '@testing-library/react-native';

/** Hai lần chạm trước khi màn kịp vẽ lại nút bị khóa. */
export async function bamDoi(nut: Parameters<typeof fireEvent.press>[0]) {
  await act(async () => {
    void fireEvent.press(nut);
    void fireEvent.press(nut);
  });
}
