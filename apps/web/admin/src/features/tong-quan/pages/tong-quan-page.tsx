import { ErrorView, FilterTabs, LoadingView } from '@gymbase/web-shared/components';
import { useListParams } from '@gymbase/web-shared/hooks';
import { LoiChao } from '../components/loi-chao';
import { NoiDungTongQuan } from '../components/noi-dung-tong-quan';
import { docKy, KY_MAC_DINH, KY_OPTIONS } from '../config/ky-bao-cao';
import { useTongQuan } from '../hooks/use-tong-quan';

const THAM_SO_KY = 'so_ngay';

/** Trang mở đầu của app quản trị: việc đang chờ và số liệu toàn hệ thống. */
export function TongQuanPage() {
  const { getParam, setParam } = useListParams();
  const soNgay = docKy(getParam(THAM_SO_KY));
  const { data, error, isPending, refetch } = useTongQuan(soNgay);

  if (isPending) return <LoadingView />;
  if (!data) return <ErrorView error={error} onRetry={() => void refetch()} />;
  return (
    <div className="flex flex-col gap-4">
      <LoiChao viecCho={data.viec_cho} />
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="text-lg font-semibold">Số liệu hệ thống</h2>
        <FilterTabs
          label="Kỳ báo cáo"
          tabs={KY_OPTIONS}
          value={String(soNgay)}
          onChange={(value) => setParam(THAM_SO_KY, value === String(KY_MAC_DINH) ? '' : value)}
        />
      </div>
      <NoiDungTongQuan tongQuan={data} />
    </div>
  );
}
