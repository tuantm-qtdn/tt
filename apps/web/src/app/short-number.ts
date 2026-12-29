/** Số gọn: 9.999, 12,4K, 3,1M. Làm tròn xuống để không hiện nhiều hơn số đang có. */
export function shortNumber(n: number): string {
  const cut = (v: number) => (Math.floor(v * 10) / 10).toLocaleString("vi-VN");
  if (n >= 1e6) return `${cut(n / 1e6)}M`;
  if (n >= 1e4) return `${cut(n / 1e3)}K`;
  return Math.floor(n).toLocaleString("vi-VN");
}
