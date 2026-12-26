import { useMutation, useQueryClient } from '@tanstack/react-query';

/** Thao tác ghi: xong thì tải lại mọi dữ liệu của các tài nguyên liên quan. */
export function useActionMutation<TInput = void, TResult = unknown>(
  action: (input: TInput) => Promise<TResult>,
  resources: readonly string[],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () =>
      Promise.all(
        resources.map((resource) => queryClient.invalidateQueries({ queryKey: [resource] })),
      ),
  });
}
