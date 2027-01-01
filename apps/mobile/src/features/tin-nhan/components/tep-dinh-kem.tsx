import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { PostVideoPlayer } from '@/shared/ui-kit/post-video-player';
import { RemoteImage } from '@/shared/ui-kit/remote-image';
import { useTepTin } from '../hooks/use-tep-tin';
import type { TepGui } from '../types';
import { TepChoXem } from './tep-cho-xem';
import { TinThoai } from './tin-thoai';
import { XemAnh } from './xem-tep';

const DAY_KHUNG = { width: '100%', height: '100%' } as const;
/** Tệp dài hoặc rộng hơn mức này thì cắt bớt trong bong bóng (bấm vào vẫn xem được cả ảnh). */
const TI_LE_HEP_NHAT = 0.5;
const TI_LE_RONG_NHAT = 2;
/** Dưới tỉ lệ này thì khống chế theo chiều cao, để ảnh dọc không chiếm hết màn. */
const TI_LE_DOC = 0.7;

const tinhTiLe = (rong?: number, cao?: number): number | undefined =>
  rong && cao ? Math.min(TI_LE_RONG_NHAT, Math.max(TI_LE_HEP_NHAT, rong / cao)) : undefined;

/** Khung theo đúng tỉ lệ của tệp; chưa biết tỉ lệ thì vuông. */
const khungTheo = (tiLe: number) => ({
  className: tiLe < TI_LE_DOC ? 'h-80' : 'w-56',
  style: { aspectRatio: tiLe },
});

/** Tỉ lệ khung hình của video: kích thước lúc chọn (tin đang gửi), hoặc đo ảnh bìa server tạo. `undefined` là chưa biết. */
export function useTiLeVideo(anhBia?: string, rong?: number, cao?: number): number | undefined {
  const [theoBia, setTheoBia] = useState<{ anhBia: string; tiLe?: number }>();
  useEffect(() => {
    if (!anhBia) return;
    let huy = false;
    Image.getSize(
      anhBia,
      (r, c) => {
        if (!huy) setTheoBia({ anhBia, tiLe: tinhTiLe(r, c) });
      },
      () => undefined,
    );
    return () => {
      huy = true;
    };
  }, [anhBia]);
  return tinhTiLe(rong, cao) ?? theoBia?.tiLe;
}

/** Tệp đính kèm trong bong bóng chat. Tin đã gửi truyền `fileId` (lấy URL ký từ server), tin đang gửi truyền `tep` trên máy. */
export function TepDinhKem({
  loai,
  fileId,
  tep,
  onGiu,
}: {
  loai: TepGui['loai'];
  fileId?: string;
  tep?: TepGui;
  /** Giữ lâu (thu hồi tin của tôi). */
  onGiu?: () => void;
}) {
  const { url, urlNho, ghiChu, thuLai } = useTepTin(fileId);
  const nguon = tep?.uri ?? url;
  if (!nguon && (ghiChu || loai !== 'ghi_am'))
    return (
      <TepChoXem
        ghiChu={ghiChu}
        thuLai={thuLai}
        onGiu={onGiu}
        className={loai === 'ghi_am' ? 'rounded-2xl px-3.5 py-2.5' : 'h-56 w-56 rounded-2xl px-4'}
      />
    );
  if (loai === 'ghi_am') return <TinThoai uri={nguon} onGiu={onGiu} />;
  if (loai === 'video')
    return <VideoTrongTin uri={nguon!} anhBia={urlNho !== url ? urlNho : undefined} tep={tep} onGiu={onGiu} />;
  return <AnhTrongTin uri={nguon!} uriNho={tep?.uri ?? urlNho} fileId={fileId} tep={tep} onGiu={onGiu} />;
}

function VideoTrongTin({
  uri,
  anhBia,
  tep,
  onGiu,
}: {
  uri: string;
  anhBia?: string;
  tep?: TepGui;
  onGiu?: () => void;
}) {
  const theoBia = useTiLeVideo(anhBia, tep?.rong, tep?.cao);
  // Video vừa duyệt xong chưa có ảnh bìa trên server: đo từ chính video.
  const [doDuoc, setDoDuoc] = useState<number>();
  const khiDoDuoc = useCallback((rong: number, cao: number) => setDoDuoc(tinhTiLe(rong, cao)), []);
  const tiLe = theoBia ?? doDuoc ?? 1;
  return (
    <View testID="khung-tep" {...khungTheo(tiLe)}>
      <PostVideoPlayer
        uri={uri}
        poster={anhBia}
        aspectRatio={tiLe}
        loop={false}
        onKichThuoc={khiDoDuoc}
        onLongPress={onGiu}
        accessibilityLabel="Video trong tin nhắn"
      />
    </View>
  );
}

function AnhTrongTin({
  uri,
  uriNho,
  fileId,
  tep,
  onGiu,
}: {
  uri: string;
  uriNho?: string;
  fileId?: string;
  tep?: TepGui;
  onGiu?: () => void;
}) {
  const [phongTo, setPhongTo] = useState(false);
  const [doDuoc, setDoDuoc] = useState<number>();
  const khung = khungTheo(tinhTiLe(tep?.rong, tep?.cao) ?? doDuoc ?? 1);
  return (
    <>
      <Pressable
        testID="khung-tep"
        onPress={() => setPhongTo(true)}
        onLongPress={onGiu}
        className={`overflow-hidden rounded-2xl ${khung.className}`}
        style={khung.style}
      >
        <RemoteImage
          uri={uriNho}
          media={fileId ? { fileId: `${fileId}.nho` } : undefined}
          accessibilityLabel="Ảnh trong tin nhắn"
          onLoad={({ nativeEvent: { source } }) => setDoDuoc(tinhTiLe(source.width, source.height))}
          style={DAY_KHUNG}
        />
      </Pressable>
      <XemAnh visible={phongTo} onDong={() => setPhongTo(false)} uri={uri} fileId={fileId} />
    </>
  );
}
