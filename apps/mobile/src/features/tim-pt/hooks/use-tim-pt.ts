import { useQuery } from '@tanstack/react-query';
import { timPtApi } from '../api/tim-pt-api';
import type { TimPtParams } from '../types';

export function useTimPt(params: TimPtParams) {
  return useQuery({
    queryKey: ['tim-pt', params],
    queryFn: () => timPtApi.tim(params),
  });
}
