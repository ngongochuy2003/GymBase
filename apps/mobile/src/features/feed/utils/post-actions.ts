import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import type { FeedPostData } from '../types';

export function buildPostLink(postId: string): string {
  try {
    return Linking.createURL('/post-detail', { queryParams: { postId } });
  } catch {
    return `gymbase://post-detail?postId=${encodeURIComponent(postId)}`;
  }
}

/** Nội dung chia sẻ một bài: tên tác giả, nội dung và liên kết. `cauMacDinh` dùng khi bài không có chữ. */
export function noiDungChiaSe(post: FeedPostData | null | undefined, cauMacDinh: string): string {
  if (!post) return cauMacDinh;
  const cau = post.content ? `${post.author.name}: ${post.content}` : cauMacDinh;
  return `${cau}\n${buildPostLink(post.id)}`;
}

export async function copyPostLink(postId: string): Promise<void> {
  await Clipboard.setStringAsync(buildPostLink(postId));
}
