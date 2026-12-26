import { ReasonDialog } from '@gymbase/web-shared/components';
import { Button } from '@gymbase/web-shared/ui';
import { useState } from 'react';
import { toast } from 'sonner';
import { KhoaTaiKhoanDialog } from '@/features/tai-khoan';
import { anDuoc } from '../config/nhan-bao-cao';
import { useXuLyBaoCao } from '../hooks/use-bao-cao';
import type { BaoCao, XuLyBaoCaoInput } from '../types';

type KetLuan = Pick<XuLyBaoCaoInput, 'trang_thai' | 'an_khan_cap'> & {
  nhan: string;
  moTa: string;
  goiY: readonly string[];
  destructive: boolean;
};

const AN_NOI_DUNG: KetLuan = {
  trang_thai: 'da_giai_quyet',
  an_khan_cap: true,
  nhan: 'Ẩn nội dung',
  moTa: 'Nội dung bị ẩn khỏi app và báo cáo được đóng. Bạn hiện lại được ở màn Bài viết.',
  goiY: ['Nội dung vi phạm quy định cộng đồng.', 'Spam, quảng cáo.'],
  destructive: true,
};
const DA_GIAI_QUYET: KetLuan = {
  trang_thai: 'da_giai_quyet',
  nhan: 'Đã giải quyết',
  moTa: 'Đóng báo cáo mà không ẩn nội dung, dùng khi bạn đã xử lý bằng cách khác.',
  goiY: ['Đã khóa tài khoản vi phạm.', 'Đã nhắc nhở người đăng.'],
  destructive: false,
};
const BO_QUA: KetLuan = {
  trang_thai: 'bo_qua',
  nhan: 'Bỏ qua',
  moTa: 'Đóng báo cáo vì không có vi phạm.',
  goiY: ['Không vi phạm quy định.', 'Báo cáo trùng.'],
  destructive: false,
};

/** Các kết luận cho một báo cáo còn mở, kèm khóa người vi phạm. */
export function XuLyBaoCao({ baoCao }: { baoCao: BaoCao }) {
  const xuLy = useXuLyBaoCao();
  const [ketLuan, setKetLuan] = useState<KetLuan | null>(null);
  const [dangKhoa, setDangKhoa] = useState(false);
  const { chu_so_huu, dang_hien } = baoCao.doi_tuong;

  return (
    <div className="flex flex-wrap gap-2">
      {anDuoc(baoCao.loai_doi_tuong) && dang_hien && (
        <Button variant="destructive" size="sm" onClick={() => setKetLuan(AN_NOI_DUNG)}>
          {AN_NOI_DUNG.nhan}
        </Button>
      )}
      {chu_so_huu?.dang_hoat_dong && (
        <Button variant="outline" size="sm" onClick={() => setDangKhoa(true)}>
          Khóa người vi phạm
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={() => setKetLuan(DA_GIAI_QUYET)}>
        {DA_GIAI_QUYET.nhan}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setKetLuan(BO_QUA)}>
        {BO_QUA.nhan}
      </Button>

      {ketLuan && (
        <ReasonDialog
          title={ketLuan.nhan}
          description={ketLuan.moTa}
          label="Ghi chú"
          confirmLabel={ketLuan.nhan}
          suggestions={ketLuan.goiY}
          destructive={ketLuan.destructive}
          onClose={() => setKetLuan(null)}
          onConfirm={async (ghiChu) => {
            await xuLy.mutateAsync({
              id: baoCao.id,
              trang_thai: ketLuan.trang_thai,
              an_khan_cap: ketLuan.an_khan_cap,
              ghi_chu_xu_ly: ghiChu,
            });
            toast.success('Đã xử lý báo cáo.');
          }}
        />
      )}
      {dangKhoa && chu_so_huu && (
        <KhoaTaiKhoanDialog
          taiKhoan={{ id: chu_so_huu.id, ho_ten: chu_so_huu.ten }}
          onClose={() => setDangKhoa(false)}
        />
      )}
    </div>
  );
}
