import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CrudApi } from '../api/crud-api';
import type { ListParams } from '../api/paging';

/**
 * Bộ hook TanStack Query cho một tài nguyên CRUD. `resource` là khóa cache, duy nhất trong app.
 * Ghi thành công thì mọi danh sách của tài nguyên được tải lại.
 */
export function createCrudHooks<TDto, TCreate, TUpdate>(
  resource: string,
  api: CrudApi<TDto, TCreate, TUpdate>,
) {
  const keys = {
    all: [resource] as const,
    list: (params: ListParams) => [resource, 'list', params] as const,
  };

  const useInvalidate = () => {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: keys.all });
  };

  return {
    keys,
    /** Giữ dữ liệu trang cũ trong lúc tải trang mới để bảng không nháy. */
    useList: (params: ListParams) =>
      useQuery({
        queryKey: keys.list(params),
        queryFn: ({ signal }) => api.list(params, signal),
        placeholderData: keepPreviousData,
      }),
    useCreate: () => {
      const invalidate = useInvalidate();
      return useMutation({
        mutationFn: (input: TCreate) => api.create(input),
        onSuccess: invalidate,
      });
    },
    useUpdate: () => {
      const invalidate = useInvalidate();
      return useMutation({
        mutationFn: ({ id, input }: { id: string; input: TUpdate }) => api.update(id, input),
        onSuccess: invalidate,
      });
    },
    useRemove: () => {
      const invalidate = useInvalidate();
      return useMutation({ mutationFn: (id: string) => api.remove(id), onSuccess: invalidate });
    },
  };
}
