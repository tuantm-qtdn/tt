/** Bản build thay bằng bảng hash (scripts/asset-versions.ts); dev và test không có. */
declare const __ASSET_VERSIONS__: Readonly<Record<string, string>> | undefined;

const VERSIONS = typeof __ASSET_VERSIONS__ === "undefined" ? {} : __ASSET_VERSIONS__;

/**
 * Địa chỉ của một file trong public (hình, tiếng), kèm hash nội dung. Nhờ vậy trình duyệt giữ file
 * mãi mà không phải hỏi lại máy chủ, còn file đổi thì địa chỉ đổi theo.
 */
export function assetUrl(path: string): string {
  const v = (VERSIONS as Readonly<Record<string, string>>)[path];
  return v ? `/${path}?v=${v}` : `/${path}`;
}
