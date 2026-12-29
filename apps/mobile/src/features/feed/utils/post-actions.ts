import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';

export function buildPostLink(postId: string): string {
  try {
    return Linking.createURL('/post-detail', { queryParams: { postId } });
  } catch {
    return `gymbase://post-detail?postId=${encodeURIComponent(postId)}`;
  }
}

export async function copyPostLink(postId: string): Promise<void> {
  await Clipboard.setStringAsync(buildPostLink(postId));
}
