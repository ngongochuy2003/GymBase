import { useState } from 'react';
import { useColorScheme } from 'nativewind';
import { ActivityIndicator, Pressable } from 'react-native';
import { Text, TextInput } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { DongChon, TheDong, ToPhuDuoi } from '@/shared/components/to-phu-duoi';
import { useGuiMotLan } from '@/shared/hooks/use-gui-mot-lan';
import { palette } from '@/shared/theme/palette';
import { type DoiTuongBaoCaoUi, layNhomLyDo, type NhomLyDo } from '../config/ly-do-bao-cao';
import { useGuiBaoCaoViPham } from '../hooks/use-trang-thai-kiem-duyet';

const TIEU_DE: Record<DoiTuongBaoCaoUi, string> = {
  bai_viet: 'Báo cáo bài viết',
  tuong_tac_bai_viet: 'Báo cáo bình luận',
  tai_khoan: 'Báo cáo người dùng',
};

export interface BaoCaoSheetProps {
  /** null là đóng. */
  doiTuong: { loai: DoiTuongBaoCaoUi; id: string } | null;
  coQuanHePt?: boolean;
  onClose(): void;
  /** Quay về menu đã mở sheet này, từ bước đầu tiên. */
  onQuayLai?(): void;
  onDaGui?(): void;
  /** Có thì màn gửi xong gợi ý chặn. */
  onChan?(): void;
}

export function BaoCaoSheet({ doiTuong, ...props }: BaoCaoSheetProps) {
  // Gắn mới theo đối tượng để mỗi lần mở bắt đầu từ bước chọn lý do.
  return doiTuong ? <NoiDung key={doiTuong.id} doiTuong={doiTuong} {...props} /> : null;
}

function NoiDung({
  doiTuong,
  coQuanHePt,
  onClose,
  onQuayLai,
  onDaGui,
  onChan,
}: BaoCaoSheetProps & { doiTuong: NonNullable<BaoCaoSheetProps['doiTuong']> }) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const gui = useGuiBaoCaoViPham();
  const [nhom, setNhom] = useState<NhomLyDo | null>(null);
  /** undefined là chưa qua bước chọn trường hợp, '' là bỏ qua. */
  const [truongHop, setTruongHop] = useState<string>();
  const [moTa, setMoTa] = useState('');

  const laNguoiDung = doiTuong.loai === 'tai_khoan';
  const buocChiTiet = nhom !== null && nhom.truongHop.length > 0 && truongHop === undefined;
  const thieuMoTa = laNguoiDung && !moTa.trim();

  const quayLai = () => {
    gui.reset();
    if (!nhom) onQuayLai?.();
    else if (!buocChiTiet && nhom.truongHop.length) setTruongHop(undefined);
    else {
      setNhom(null);
      setTruongHop(undefined);
    }
  };

  const guiMotLan = useGuiMotLan();
  const handleGui = () => {
    if (!nhom || thieuMoTa || gui.isPending) return;
    const dong = [truongHop ? `Trường hợp: ${truongHop}` : '', moTa.trim()].filter(Boolean);
    guiMotLan((moLai) =>
      gui.mutate(
        {
          loai_doi_tuong: doiTuong.loai,
          doi_tuong_id: doiTuong.id,
          ly_do: nhom.id,
          mo_ta: dong.join('\n') || undefined,
        },
        { onSuccess: () => onDaGui?.(), onSettled: moLai },
      ),
    );
  };

  const coQuayLai = !gui.data && (nhom !== null || onQuayLai !== undefined);

  return (
    <ToPhuDuoi
      tieuDe={TIEU_DE[doiTuong.loai]}
      onClose={onClose}
      onQuayLai={coQuayLai ? quayLai : undefined}
    >
      {gui.data ? (
        <>
          <Text className="text-base text-foreground">
            Đã gửi báo cáo. Quản trị viên xử lý trong vòng 3 ngày.
          </Text>
          <Text selectable className="text-sm text-muted-foreground">
            Mã báo cáo: {gui.data.id}
          </Text>
          {onChan ? (
            <TheDong>
              <DongChon nhan="Chặn tài khoản này" icon="ban-outline" nguyHiem onPress={onChan} />
            </TheDong>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            className="min-h-[52px] items-center justify-center rounded-2xl bg-primary"
          >
            <Text className="text-base font-bold text-primary-foreground">Xong</Text>
          </Pressable>
        </>
      ) : !nhom ? (
        <>
          <Text className="px-1 text-sm text-muted-foreground">Bạn muốn báo cáo về điều gì?</Text>
          <TheDong>
            {layNhomLyDo(doiTuong.loai, coQuanHePt).map((muc) => (
              <DongChon key={muc.id} nhan={muc.nhan} icon={muc.icon} onPress={() => setNhom(muc)} />
            ))}
          </TheDong>
        </>
      ) : buocChiTiet ? (
        <>
          <Text className="px-1 text-sm text-muted-foreground">{nhom.nhan}</Text>
          <TheDong>
            {nhom.truongHop.map((muc) => (
              <DongChon key={muc.nhan} nhan={muc.nhan} onPress={() => setTruongHop(muc.nhan)} />
            ))}
            <DongChon nhan="Bỏ qua" onPress={() => setTruongHop('')} />
          </TheDong>
        </>
      ) : (
        <>
          <Text className="px-1 text-sm text-muted-foreground">
            {[nhom.nhan, truongHop].filter(Boolean).join(' · ')}
          </Text>
          <TextInput
            accessibilityLabel="Mô tả"
            value={moTa}
            onChangeText={setMoTa}
            multiline
            maxLength={900}
            placeholder={laNguoiDung ? 'Mô tả sự việc (bắt buộc)' : 'Mô tả thêm (không bắt buộc)'}
            placeholderTextColor={colors.muted}
            textAlignVertical="top"
            className="min-h-[120px] rounded-2xl border border-input bg-card p-4 text-base text-foreground"
          />
          {gui.error ? (
            <Text className="text-sm text-destructive">{toApiError(gui.error).message}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi báo cáo"
            accessibilityState={{ disabled: thieuMoTa || gui.isPending }}
            disabled={thieuMoTa || gui.isPending}
            onPress={handleGui}
            className={`min-h-[52px] items-center justify-center rounded-2xl bg-primary ${thieuMoTa ? 'opacity-50' : ''}`}
          >
            {gui.isPending ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text className="text-base font-bold text-primary-foreground">Gửi báo cáo</Text>
            )}
          </Pressable>
        </>
      )}
    </ToPhuDuoi>
  );
}
