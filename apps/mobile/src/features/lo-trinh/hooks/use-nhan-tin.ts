import { useRef } from 'react';
import { Alert } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { ApiError, toApiError } from '@/core/api/api-error';
import { tinNhanApi } from '@/features/tin-nhan';
import { moMan } from '@/shared/navigation';
import { loTrinhApi } from '../api/lo-trinh-api';

/** Mở cuộc trò chuyện từ các màn lộ trình: với một người, với PT phụ trách, hoặc với Nhóm chat của lộ trình. */
export function useNhanTin() {
  const router = useRouter();
  const dangMo = useRef(false);

  const moChat = (params: { id: string } | { nguoiNhanId: string }) =>
    moMan(router, { pathname: '/chat', params } as unknown as Href);

  /** Phải hỏi server trước khi biết mở hội thoại nào; bấm dồn trong lúc chờ thì bỏ qua. */
  async function hoiRoiMo(lay: () => Promise<Parameters<typeof moChat>[0]>) {
    if (dangMo.current) return;
    dangMo.current = true;
    try {
      moChat(await lay());
    } catch (loi) {
      Alert.alert('Không mở được tin nhắn', toApiError(loi).message);
    } finally {
      dangMo.current = false;
    }
  }

  return {
    voiNguoi: (nguoiNhanId: string) => moChat({ nguoiNhanId }),
    voiPt: (loTrinhId: string) =>
      hoiRoiMo(async () => {
        const { pt } = await loTrinhApi.chiTiet(loTrinhId);
        if (!pt) throw new ApiError('Lộ trình này không có PT.');
        return { nguoiNhanId: pt.tai_khoan_id };
      }),
    voiNhom: (loTrinhId: string) =>
      hoiRoiMo(async () => ({ id: (await tinNhanApi.layNhomChatCuaLoTrinh(loTrinhId)).id })),
  };
}
