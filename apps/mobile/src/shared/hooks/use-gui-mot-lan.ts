import { useCallback, useRef } from 'react';

/**
 * Chặn bấm đôi ở nút gửi: `disabled={isPending}` chỉ có hiệu lực sau lần vẽ lại, nên lần chạm thứ hai vẫn lọt vào. Việc gửi nhận
 * hàm `moLai` để gọi khi lỗi (bấm gửi lại được); gửi xong thì giữ khóa vì màn đang đóng.
 */
export function useGuiMotLan(): (gui: (moLai: () => void) => void) => void {
  const dangGui = useRef(false);
  return useCallback((gui) => {
    if (dangGui.current) return;
    dangGui.current = true;
    gui(() => {
      dangGui.current = false;
    });
  }, []);
}
