import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';
import { buildPostLink, copyPostLink } from '../src/features/feed/utils/post-actions';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

test('sao chép liên kết bài viết vào clipboard, không mở bảng chia sẻ', async () => {
  const share = jest.spyOn(Share, 'share');

  await copyPostLink('bai-1');

  expect(Clipboard.setStringAsync).toHaveBeenCalledWith(buildPostLink('bai-1'));
  expect(share).not.toHaveBeenCalled();
});
