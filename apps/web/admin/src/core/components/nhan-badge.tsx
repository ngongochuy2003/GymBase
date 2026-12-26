import { Badge } from '@gymbase/web-shared/ui';
import type { BoNhan } from '../nhan';

export function NhanBadge({ bo, value }: { bo: BoNhan; value: string }) {
  const { label, badge } = bo.get(value);
  return <Badge variant={badge}>{label}</Badge>;
}
