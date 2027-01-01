/** UUID v7 (sắp được theo thời gian) làm mã chống tạo trùng; không phải bí mật nên `Math.random` là đủ. */
export function taoUuidV7(luc = Date.now()): string {
  const hex = luc.toString(16).padStart(12, '0');
  const duoi = 'xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
  return `${hex.slice(0, 8)}-${hex.slice(8)}-7${duoi}`;
}

/**
 * Mã chống tạo trùng cho một lần soạn. Lần gửi trước lỗi (có thể server đã nhận, vd quá thời gian chờ) mà nội dung không đổi
 * thì `lay` trả đúng mã cũ; đổi nội dung hoặc đã `xong` thì mã mới.
 */
export function taoMaChongTrung() {
  let dangDo: { noiDung: string; ma: string } | null = null;
  return {
    lay(noiDung: unknown): string {
      const chu = JSON.stringify(noiDung);
      if (dangDo?.noiDung !== chu) dangDo = { noiDung: chu, ma: taoUuidV7() };
      return dangDo.ma;
    },
    xong() {
      dangDo = null;
    },
  };
}
