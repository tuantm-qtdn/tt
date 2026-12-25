/** Nơi nút quay lại dẫn về khi mở màn phụ từ chỗ khác Động phủ: `<Link state={backTo("/vao-tran")}>`. */
export const backTo = (path: string) => ({ back: path });

export const backPath = (state: unknown): string =>
  (state as { back?: string } | null)?.back ?? "/";
