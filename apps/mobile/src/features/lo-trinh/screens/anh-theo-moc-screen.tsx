import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { Rise } from '@/shared/motion';
import { useTheme } from '@/shared/theme/theme';
import { DauManCheckIn } from '../components/check-in-bua-an';
import { KhungThe } from '../components/khung-the';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useLoTrinhChiTiet } from '../hooks/use-lo-trinh-cua-toi';
import { useDoiCheDoXem, useTienDo } from '../hooks/use-tien-do';
import type { AnhDaGhi, QuyenXemAnh } from '../types';
import { laKhongXemDuoc } from '../utils/loi-xem';
import { QUYEN_XEM } from '../utils/quyen-xem';
import { canNangTaiTuan, soThapPhan } from '../utils/tien-do';

/** Hàng chip chọn một mốc ảnh cho một bên của phần so sánh. */
function ChonMoc({
  nhan,
  cacMoc,
  chon,
  onChon,
}: {
  nhan: string;
  cacMoc: readonly AnhDaGhi[];
  chon: string;
  onChon(id: string): void;
}) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row flex-wrap items-center gap-2">
      <Text variant="muted" className="w-20 text-sm">
        {nhan}
      </Text>
      {cacMoc.map((m) => {
        const dangChon = m.id === chon;
        return (
          <Pressable
            key={m.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: dangChon }}
            accessibilityLabel={`${nhan} Tuần ${m.tuan}`}
            onPress={() => onChon(m.id)}
            className={cn(
              'rounded-full border px-3 py-1.5',
              dangChon ? 'border-transparent bg-primary' : 'border-border bg-card',
            )}
          >
            <Text
              className={cn(
                'text-sm font-medium',
                dangChon ? 'text-primary-foreground' : 'text-muted-foreground',
              )}
            >
              Tuần {m.tuan}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Một cột của phần so sánh: nhãn tuần, ảnh tỉ lệ 3:4 và cân nặng tại mốc đó (nếu biết). */
function CotSoSanh({ moc, canNang, donVi }: { moc: AnhDaGhi; canNang?: number; donVi: string }) {
  return (
    <View className="flex-1 gap-2">
      <Text className="text-center text-sm font-bold">Tuần {moc.tuan}</Text>
      <View className="aspect-[3/4] overflow-hidden rounded-xl bg-secondary">
        <Image
          source={{ uri: moc.uri }}
          accessibilityLabel={`Ảnh cơ thể tuần ${moc.tuan}`}
          resizeMode="cover"
          className="size-full"
        />
      </View>
      <Text variant="muted" className="text-center text-sm">
        {canNang === undefined ? '—' : `${soThapPhan(canNang)} ${donVi}`}
      </Text>
    </View>
  );
}

/** Nhãn ai xem được ảnh: biểu tượng và chữ theo N33. */
function NhanQuyenXem({ quyenXem }: { quyenXem: QuyenXemAnh }) {
  const { colors } = useTheme();
  const q = QUYEN_XEM.find((x) => x.gia === quyenXem);
  if (!q) return null;
  return (
    <View className="flex-row items-center gap-1">
      <Icon name={q.icon} size={14} color={colors.muted} />
      <Text variant="muted" className="text-xs">
        {q.nhan}
      </Text>
    </View>
  );
}

/** Đổi ai xem được một ảnh đã lưu: bấm "Đổi chế độ xem" rồi chọn, để không đổi nhầm bằng một lần chạm. */
function DoiCheDoXem({ anh }: { anh: AnhDaGhi }) {
  const doi = useDoiCheDoXem();
  const [mo, setMo] = useState(false);
  if (!mo) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Đổi chế độ xem ảnh tuần ${anh.tuan}`}
        hitSlop={8}
        onPress={() => setMo(true)}
        className="self-start"
      >
        <Text className="text-sm font-medium text-primary">Đổi chế độ xem</Text>
      </Pressable>
    );
  }
  return (
    <View className="gap-1">
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {QUYEN_XEM.map((q) => {
          const dangChon = q.gia === anh.quyenXem;
          return (
            <Pressable
              key={q.gia}
              accessibilityRole="radio"
              accessibilityState={{ checked: dangChon, disabled: doi.isPending }}
              accessibilityLabel={`${q.nhan} ảnh tuần ${anh.tuan}`}
              disabled={doi.isPending}
              onPress={() =>
                doi.mutate({ id: anh.id, cheDo: q.gia }, { onSuccess: () => setMo(false) })
              }
              className={cn(
                'rounded-full border px-3 py-1.5',
                dangChon ? 'border-transparent bg-primary' : 'border-border bg-card',
              )}
            >
              <Text
                className={cn(
                  'text-sm font-medium',
                  dangChon ? 'text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                {q.nhan}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {doi.error ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {doi.error.message}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Ảnh cơ thể theo mốc chi tiết (HV-07, tab Ảnh cơ thể): so sánh hai mốc bất kỳ cạnh nhau kèm cân nặng và khoảng cách
 * giữa hai mốc, rồi danh sách mọi mốc đã chụp (mới nhất ở trên) kèm chế độ xem của từng ảnh (N33), đổi được (N74). Mở
 * từ "Xem tất cả" cạnh ảnh theo mốc ở màn Chi tiết lộ trình.
 */
// TODO(ROUTE): chưa có xem ảnh lớn toàn màn hình.
export function AnhTheoMocScreen({ id, hocVienId }: { id?: string; hocVienId?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { du, dangTai, loi, thuLai } = useTienDo(id, hocVienId);
  // Lộ trình tự tạo không có PT nên không có chuyện chọn ai xem được ảnh.
  const tuTao = useLoTrinhChiTiet(hocVienId ? undefined : id).data?.tu_tao;
  const tienDo = laKhongXemDuoc(loi) ? undefined : du;
  const cacMoc = tienDo?.anhMoc ?? [];
  // Mặc định so sánh mốc đầu với mốc mới nhất.
  const [truocChon, setTruoc] = useState<string>();
  const [sauChon, setSau] = useState<string>();

  const content = (() => {
    if (!tienDo) {
      return (
        <TrangThaiTai
          dangTai={dangTai}
          loi={loi}
          thuLai={thuLai}
          chuKhongCo="Không tìm thấy lộ trình."
        />
      );
    }
    const donVi = 'kg';
    const canNang = tienDo.canNang;
    const truoc = cacMoc.find((m) => m.id === (truocChon ?? cacMoc[0]?.id));
    const sau = cacMoc.find((m) => m.id === (sauChon ?? cacMoc.at(-1)?.id));
    const kgTruoc = truoc ? canNangTaiTuan(canNang, truoc.tuan) : undefined;
    const kgSau = sau ? canNangTaiTuan(canNang, sau.tuan) : undefined;
    const doi =
      kgTruoc !== undefined && kgSau !== undefined
        ? Math.round((kgSau - kgTruoc) * 10) / 10
        : undefined;
    const khoangTuan = truoc && sau ? Math.abs(sau.tuan - truoc.tuan) : 0;

    return (
      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
      >
        {cacMoc.length === 0 ? (
          <KhungThe icon="images" tieuDe="Ảnh cơ thể theo mốc">
            <Text variant="muted">
              {`Chưa có ảnh nào. Ảnh ${hocVienId ? 'học viên' : 'bạn'} ghi ở nhiệm vụ Ảnh cơ thể sẽ xuất hiện ở đây.`}
            </Text>
          </KhungThe>
        ) : (
          <>
            <Rise>
              <KhungThe icon="images" tieuDe="So sánh mốc">
                {cacMoc.length >= 2 && truoc && sau ? (
                  <>
                    <View className="gap-2">
                      <ChonMoc nhan="Mốc trước" cacMoc={cacMoc} chon={truoc.id} onChon={setTruoc} />
                      <ChonMoc nhan="Mốc sau" cacMoc={cacMoc} chon={sau.id} onChon={setSau} />
                    </View>
                    <View className="flex-row gap-3">
                      <CotSoSanh moc={truoc} canNang={kgTruoc} donVi={donVi} />
                      <CotSoSanh moc={sau} canNang={kgSau} donVi={donVi} />
                    </View>
                    <Text variant="muted" className="text-center text-sm">
                      {khoangTuan === 0 ? 'Cùng một mốc' : `Cách nhau ${khoangTuan} tuần`}
                      {doi === undefined || khoangTuan === 0
                        ? ''
                        : ` • ${doi > 0 ? '+' : doi < 0 ? '−' : ''}${soThapPhan(Math.abs(doi))} ${donVi}`}
                    </Text>
                  </>
                ) : (
                  <Text variant="muted">Cần ít nhất 2 ảnh mốc để so sánh.</Text>
                )}
              </KhungThe>
            </Rise>

            <Rise delay={120}>
              <KhungThe icon="clock" tieuDe="Các mốc đã chụp" chuPhu={`${cacMoc.length} ảnh`}>
                <View>
                  {[...cacMoc].reverse().map((m, i) => {
                    const kg = canNangTaiTuan(canNang, m.tuan);
                    return (
                      <View
                        key={m.id}
                        className={cn(
                          'flex-row items-center gap-3 py-3',
                          i > 0 && 'border-t border-border',
                        )}
                      >
                        <View className="aspect-[3/4] w-16 overflow-hidden rounded-lg bg-secondary">
                          <Image
                            source={{ uri: m.uri }}
                            accessibilityLabel={`Ảnh mốc tuần ${m.tuan}`}
                            resizeMode="cover"
                            className="size-full"
                          />
                        </View>
                        <View className="flex-1 gap-1">
                          <Text className="font-bold">Tuần {m.tuan}</Text>
                          <Text variant="muted" className="text-sm">
                            {kg === undefined ? 'Chưa ghi cân nặng' : `${soThapPhan(kg)} ${donVi}`}
                          </Text>
                          {tuTao ? null : <NhanQuyenXem quyenXem={m.quyenXem} />}
                          {hocVienId || tuTao ? null : <DoiCheDoXem anh={m} />}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </KhungThe>
            </Rise>
          </>
        )}
      </ScrollView>
    );
  })();

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe="Ảnh cơ thể theo mốc"
        phuDe={tienDo ? `Lộ trình: ${tienDo.ten}` : ''}
        onQuayLai={() => router.back()}
      />
      {content}
    </View>
  );
}
