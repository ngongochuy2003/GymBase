import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';
import { moMan } from '@/shared/navigation';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/core/api/api-error';
import { SO_BAN_MOI_LAN_DUYET, type BanDuyetDto } from '../api/lo-trinh-api';
import { DauManCheckIn } from '../components/check-in-bua-an';
import { ChipLoc } from '../components/chip-loc';
import { TheDuyetNhanh } from '../components/the-duyet-nhanh';
import { DuoiHangCho } from '../components/quan-ly/duoi-hang-cho';
import { useDanhGiaTrongHang, useDuyetNhieu, useHangChoDuyet } from '../hooks/use-check-in';
import type { LoaiCheckIn } from '../types';

type LocLoai = 'tat_ca' | LoaiCheckIn;

const LOAI: readonly { gia: LocLoai; nhan: string }[] = [
  { gia: 'tat_ca', nhan: 'Tất cả' },
  { gia: 'bua_an', nhan: 'Bữa ăn' },
  { gia: 'buoi_tap', nhan: 'Buổi tập' },
];

/** Dải báo tự ẩn sau chừng này; đủ lâu để đọc câu dài nhất (có bản bị bỏ qua). */
const THOI_GIAN_BAO_MS = 8000;

const baoDaGui = (so: number) => `Đã gửi đánh giá cho ${so} check-in.`;

const thongBaoLoi = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Có lỗi xảy ra. Vui lòng thử lại.';

/** Câu báo cho các bản bị bỏ qua, theo mã lỗi server trả về. */
const CHU_BO_QUA: Readonly<Record<string, (so: number) => string>> = {
  CHECK_IN_CHANGED: (so) => `${so} check-in học viên vừa sửa, chưa ghi. Hãy xem lại rồi đánh giá.`,
  CHECK_IN_REVIEWED: (so) => `${so} check-in đã được đánh giá trước đó.`,
  ROADMAP_CLOSED: (so) => `${so} check-in thuộc lộ trình đã đóng, chưa ghi.`,
};

/**
 * PT-05 Duyệt nhanh check-in (N43): ảnh lớn của nhiều học viên trên một màn, duyệt hoặc yêu cầu bổ sung ngay trên thẻ, hoặc
 * chọn nhiều bản hoặc duyệt tất cả bản đang hiện một lần. Bản học viên vừa sửa thì không ghi, báo PT xem lại (N13). Có
 * `loTrinhId` thì chỉ lộ trình đó.
 */
// TODO(ROUTE): ảnh phóng to chưa kéo, thu phóng được.
export function DuyetNhanhScreen({ loTrinhId }: { loTrinhId?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const hang = useHangChoDuyet(loTrinhId, true);
  const danhGia = useDanhGiaTrongHang();
  const duyetNhieu = useDuyetNhieu();
  const dangGui = danhGia.isPending || duyetNhieu.isPending;
  const [loai, setLoai] = useState<LocLoai>('tat_ca');
  // Phiên bản của từng bản lúc PT chọn: bản đổi sau đó thì server bỏ qua (N13).
  const [daChon, setDaChon] = useState<Readonly<Record<string, number>>>({});
  // Các bản đang chờ xác nhận duyệt; `null` là chưa hỏi.
  const [hoi, setHoi] = useState<BanDuyetDto[] | null>(null);
  const [anh, setAnh] = useState<string | null>(null);
  const [thongBao, setThongBao] = useState<string>();
  useEffect(() => {
    if (!thongBao) return;
    const hen = setTimeout(() => setThongBao(undefined), THOI_GIAN_BAO_MS);
    return () => clearTimeout(hen);
  }, [thongBao]);

  const danhSach = hang.danhSach.filter((m) => loai === 'tat_ca' || m.loai === loai);
  // Chỉ tính các bản đang hiện, để không duyệt nhầm bản đã bị bộ lọc giấu đi.
  const chonDuoc = danhSach
    .filter((m) => m.id in daChon)
    .map((m) => ({ id: m.id, phien_ban: daChon[m.id]! }));

  const boChon = (id: string) =>
    setDaChon((cu) => Object.fromEntries(Object.entries(cu).filter(([x]) => x !== id)));

  const danhGiaMot = async (
    id: string,
    phienBan: number,
    trangThai: 'dat' | 'can_dieu_chinh',
    nhanXet = '',
  ) => {
    setThongBao(undefined);
    try {
      await danhGia.mutateAsync({
        id,
        trang_thai: trangThai,
        phien_ban: phienBan,
        nhan_xet: nhanXet,
      });
      boChon(id);
      setThongBao(baoDaGui(1));
    } catch (e) {
      setThongBao(thongBaoLoi(e));
    }
  };

  const duyetCacBan = async (cacBan: BanDuyetDto[]) => {
    setThongBao(undefined);
    let xong = 0;
    // Số bản đã có câu trả lời của server.
    let daTraLoi = 0;
    const boQua: Record<string, number> = {};
    let loi = '';
    try {
      for (let i = 0; i < cacBan.length; i += SO_BAN_MOI_LAN_DUYET) {
        const lo = cacBan.slice(i, i + SO_BAN_MOI_LAN_DUYET);
        const ketQua = await duyetNhieu.mutateAsync(lo);
        daTraLoi += lo.length;
        xong += ketQua.da_duyet.length;
        ketQua.bo_qua.forEach((b) => (boQua[b.ly_do] = (boQua[b.ly_do] ?? 0) + 1));
      }
      setDaChon({});
    } catch (e) {
      // Mất mạng hay quá giờ chờ thì server có thể vẫn ghi, nên không nói là chưa ghi.
      loi = `${thongBaoLoi(e)} Chưa rõ kết quả của ${cacBan.length - daTraLoi} check-in còn lại, hãy xem lại danh sách.`;
    }
    const phan = [
      xong > 0 ? baoDaGui(xong) : '',
      ...Object.entries(boQua).map(([lyDo, so]) => CHU_BO_QUA[lyDo]?.(so) ?? ''),
      loi,
    ];
    setThongBao(phan.filter(Boolean).join(' ') || undefined);
  };

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe="Duyệt nhanh"
        phuDe={hang.dangTai || hang.loi ? '' : `${hang.tong} check-in chờ duyệt`}
        onQuayLai={() => router.back()}
      />
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full max-w-[680px] gap-3 self-center px-4"
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
      >
        <ChipLoc nhom="loại" luaChon={LOAI} chon={loai} onChon={setLoai} />
        {thongBao ? (
          <View accessibilityRole="alert" className="rounded-xl bg-secondary p-3">
            <Text className="text-sm">{thongBao}</Text>
          </View>
        ) : null}
        {danhSach.map((m) => (
          <TheDuyetNhanh
            key={m.id}
            muc={m}
            daChon={m.id in daChon}
            dangGui={dangGui}
            onChon={() =>
              m.id in daChon ? boChon(m.id) : setDaChon((cu) => ({ ...cu, [m.id]: m.phienBan }))
            }
            onDuyet={() => void danhGiaMot(m.id, m.phienBan, 'dat')}
            onBoSung={(nhanXet, phienBan) =>
              void danhGiaMot(m.id, phienBan, 'can_dieu_chinh', nhanXet)
            }
            onXemAnh={setAnh}
            onXemChiTiet={() =>
              moMan(router, {
                pathname: '/danh-gia-check-in',
                params: { loTrinhId: m.loTrinhId, checkInId: m.id, tuDuyetNhanh: '1' },
              })
            }
          />
        ))}
        {danhSach.length === 0 && !hang.loi ? (
          <Text variant="muted" className="py-8 text-center text-sm">
            {hang.dangTai
              ? 'Đang tải…'
              : hang.conTrangSau
                ? 'Chưa thấy trong phần đã tải. Bấm "Xem thêm".'
                : 'Không còn check-in nào chờ duyệt.'}
          </Text>
        ) : null}
        <DuoiHangCho hangCho={hang} />
      </ScrollView>

      {danhSach.length > 0 ? (
        <View
          className="flex-row gap-3 border-t border-border bg-background px-4 pt-3"
          style={{ paddingBottom: 12 + insets.bottom }}
        >
          <Button
            variant="outline"
            shape="pill"
            accessibilityLabel={`Duyệt tất cả ${danhSach.length} check-in`}
            disabled={dangGui}
            onPress={() => setHoi(danhSach.map((m) => ({ id: m.id, phien_ban: m.phienBan })))}
            className="flex-1"
          >
            <Text>Duyệt tất cả</Text>
          </Button>
          <Button
            shape="pill"
            accessibilityLabel={`Duyệt ${chonDuoc.length} check-in đã chọn`}
            disabled={dangGui || chonDuoc.length === 0}
            onPress={() => setHoi(chonDuoc)}
            className="flex-1"
          >
            <Text>Duyệt ({chonDuoc.length})</Text>
          </Button>
        </View>
      ) : null}

      {hoi ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setHoi(null)}>
          <View className="flex-1 items-center justify-center bg-black/40 px-5">
            <View
              accessibilityViewIsModal
              className="w-full max-w-[420px] gap-4 rounded-3xl bg-background p-5"
            >
              <Text accessibilityRole="header" className="text-xl font-bold">
                Duyệt {hoi.length} check-in?
              </Text>
              <Text variant="muted" className="text-sm leading-5">
                Duyệt rồi thì học viên không sửa được nữa.
              </Text>
              <View className="flex-row gap-3">
                <Button
                  variant="outline"
                  shape="pill"
                  accessibilityLabel="Hủy"
                  onPress={() => setHoi(null)}
                  className="flex-1"
                >
                  <Text>Hủy</Text>
                </Button>
                <Button
                  shape="pill"
                  accessibilityLabel="Xác nhận duyệt"
                  onPress={() => {
                    setHoi(null);
                    void duyetCacBan(hoi);
                  }}
                  className="flex-1"
                >
                  <Text>Duyệt</Text>
                </Button>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {anh ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setAnh(null)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng ảnh"
            onPress={() => setAnh(null)}
            className="flex-1 items-center justify-center bg-black/90"
          >
            <Image source={{ uri: anh }} resizeMode="contain" className="size-full" />
          </Pressable>
        </Modal>
      ) : null}
    </KeyboardAvoider>
  );
}
