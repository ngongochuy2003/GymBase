import { formatNumber } from '@gymbase/web-shared/lib';

export type MucSoLieu = { nhan: string; giaTri: number };

/** Vài con số nhỏ đặt cạnh nhau, không cần biểu đồ. */
export function LuoiSoLieu({ mucs }: { mucs: readonly MucSoLieu[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
      {mucs.map(({ nhan, giaTri }) => (
        <div key={nhan} className="flex flex-col-reverse">
          <dt className="text-sm text-muted-foreground">{nhan}</dt>
          <dd className="text-xl font-semibold text-section">{formatNumber(giaTri)}</dd>
        </div>
      ))}
    </dl>
  );
}
