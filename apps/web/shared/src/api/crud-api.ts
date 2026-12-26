import type { ApiClient } from './client';
import { toPagingQuery, type ListParams, type PagingResult } from './paging';

export type CrudApi<TDto, TCreate, TUpdate> = {
  list(params: ListParams, signal?: AbortSignal): Promise<PagingResult<TDto>>;
  get(id: string, signal?: AbortSignal): Promise<TDto>;
  create(input: TCreate): Promise<TDto>;
  update(id: string, input: TUpdate): Promise<TDto>;
  remove(id: string): Promise<void>;
};

/**
 * Năm thao tác của một tài nguyên theo `BaseCrudController` phía backend
 * (GET danh sách, GET {id}, POST, PUT {id}, DELETE {id}). `path` ví dụ `/users`.
 */
export function createCrudApi<TDto, TCreate, TUpdate>(
  client: ApiClient,
  path: string,
): CrudApi<TDto, TCreate, TUpdate> {
  const one = (id: string) => `${path}/${encodeURIComponent(id)}`;
  return {
    async list(params, signal) {
      const { data } = await client.get<PagingResult<TDto>>(path, {
        params: toPagingQuery(params),
        signal,
      });
      return data;
    },
    async get(id, signal) {
      const { data } = await client.get<TDto>(one(id), { signal });
      return data;
    },
    async create(input) {
      const { data } = await client.post<TDto>(path, input);
      return data;
    },
    async update(id, input) {
      const { data } = await client.put<TDto>(one(id), input);
      return data;
    },
    async remove(id) {
      await client.delete(one(id));
    },
  };
}
