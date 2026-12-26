import { Button } from '@gymbase/web-shared/ui';
import { Eye, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { laAnh, laVideo } from '../config/nhan-tep';

type Props = { url: string | null; loaiMime: string; moTa: string };

const ThongBaoTep = ({ children }: { children: string }) => (
  <p className="rounded-lg bg-muted p-6 text-center text-sm text-muted-foreground">{children}</p>
);

function PhuongTien({ url, loaiMime, moTa }: { url: string; loaiMime: string; moTa: string }) {
  const [loi, setLoi] = useState(false);
  const onError = () => setLoi(true);
  const lop = 'max-h-[50vh] w-full rounded-lg bg-muted object-contain';
  if (loi) return <ThongBaoTep>Không tải được tệp từ kho lưu trữ.</ThongBaoTep>;
  if (laAnh(loaiMime)) return <img src={url} alt={moTa} className={lop} onError={onError} />;
  if (laVideo(loaiMime)) {
    return <video src={url} controls className={lop} onError={onError} />;
  }
  return <audio src={url} controls className="w-full" onError={onError} />;
}

const coTheNhung = (loaiMime: string) => /^(image|video|audio)\//.test(loaiMime);

/** Xem một tệp của người dùng. Ảnh và video được che sẵn vì có thể nhạy cảm; tài liệu mở ở tab mới. */
export function XemTep({ url, loaiMime, moTa }: Props) {
  const [hien, setHien] = useState(false);

  if (!url) {
    return <ThongBaoTep>Kho lưu trữ hiện không cấp được bản xem trước cho tệp này.</ThongBaoTep>;
  }
  if (!coTheNhung(loaiMime)) {
    return (
      <Button asChild variant="outline">
        <a href={url} target="_blank" rel="noopener noreferrer">
          <ExternalLink aria-hidden />
          Mở tài liệu ở tab mới
        </a>
      </Button>
    );
  }
  if (!hien) {
    return (
      <button
        type="button"
        onClick={() => setHien(true)}
        className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-lg bg-info-strong text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Eye className="size-6" aria-hidden />
        Có thể nhạy cảm, bấm để xem
      </button>
    );
  }
  return <PhuongTien url={url} loaiMime={loaiMime} moTa={moTa} />;
}
