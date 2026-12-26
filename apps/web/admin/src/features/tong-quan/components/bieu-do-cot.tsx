import { cn, formatNumber } from '@gymbase/web-shared/lib';
import { Card } from '@gymbase/web-shared/ui';
import { mocCaoNhat, type Cot } from '../lib/theo-thoi-gian';

type Props = {
  tieuDe: string;
  /** Lớp màu nền của cột, ví dụ `bg-chart-1`. */
  mau: string;
  cot: readonly Cot[];
  /** Tên cột đầu của bảng số liệu: "Ngày" hoặc "Tuần". */
  tenKy: string;
};

const PHAN_TRAM = 100;

function BangSoLieu({ tieuDe, cot, tenKy }: Omit<Props, 'mau'>) {
  return (
    <details className="text-sm">
      <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Xem bảng số liệu
      </summary>
      <div className="mt-2 max-h-48 overflow-y-auto">
        <table className="w-full">
          <caption className="sr-only">{tieuDe}</caption>
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">{tenKy}</th>
              <th className="py-1 text-right font-medium">Số lượng</th>
            </tr>
          </thead>
          <tbody>
            {cot.map(({ nhan, giaTri }) => (
              <tr key={nhan} className="border-t border-border">
                <td className="py-1">{nhan}</td>
                <td className="py-1 text-right tabular-nums">{formatNumber(giaTri)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Một cột cao hết khung để dễ trỏ chuột; số liệu hiện khi trỏ vào. */
function CotBieuDo({
  cot,
  moc,
  mau,
  viTri,
}: {
  cot: Cot;
  moc: number;
  mau: string;
  viTri: number;
}) {
  return (
    <div className="group relative flex h-full flex-1 items-end justify-center hover:bg-muted">
      <div
        className={cn('w-full max-w-6 rounded-t', mau)}
        style={{ height: `${(cot.giaTri / moc) * PHAN_TRAM}%` }}
      />
      <div
        className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background shadow group-hover:block"
        // Cột bên trái mở sang phải, cột bên phải mở sang trái, để không tràn khỏi thẻ.
        style={viTri < 0.5 ? { left: 0 } : { right: 0 }}
      >
        <span className="font-semibold">{formatNumber(cot.giaTri)}</span> · {cot.nhan}
      </div>
    </div>
  );
}

/** Số lượng theo thời gian của một chỉ số: tổng cả kỳ, biểu đồ cột và bảng số liệu. */
export function BieuDoCot({ tieuDe, mau, cot, tenKy }: Props) {
  const tong = cot.reduce((cong, { giaTri }) => cong + giaTri, 0);
  const moc = mocCaoNhat(Math.max(0, ...cot.map(({ giaTri }) => giaTri)));
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium">{tieuDe}</h3>
        <span className="text-xl font-semibold">{formatNumber(tong)}</span>
      </div>
      <div
        role="img"
        aria-label={`${tieuDe}: tổng ${formatNumber(tong)}. Mở bảng số liệu để xem từng ${tenKy.toLowerCase()}.`}
        className="flex gap-2"
      >
        <div className="flex h-36 w-7 shrink-0 flex-col justify-between text-right text-xs leading-none text-muted-foreground">
          {[moc, moc / 2, 0].map((giaTri) => (
            <span key={giaTri}>{formatNumber(giaTri)}</span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative flex h-36 gap-0.5 border-b border-border">
            <span aria-hidden className="absolute inset-x-0 top-0 border-t border-border" />
            <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-border" />
            {cot.map((c, i) => (
              <CotBieuDo key={c.nhan} cot={c} moc={moc} mau={mau} viTri={i / cot.length} />
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{cot[0]?.nhan}</span>
            <span>{cot.at(-1)?.nhan}</span>
          </div>
        </div>
      </div>
      <BangSoLieu tieuDe={tieuDe} cot={cot} tenKy={tenKy} />
    </Card>
  );
}
