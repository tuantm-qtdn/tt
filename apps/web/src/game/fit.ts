/** Chiều ngang mục tiêu của màn trận theo pixel game (mục 5.1). */
const TARGET_W = 360;

/** Từ cạnh ngắn này trở lên là iPad hoặc máy tính. */
const PAD_SIDE = 600;
/** Diện tích trận nhìn thấy trên màn lớn, px game: xấp xỉ điện thoại nên dọc hay ngang đều khó như nhau. */
const PAD_AREA = 300_000;

/**
 * Phóng nguyên lần để pixel luôn vuông và sắc: điện thoại lấy bề ngang gần 360 px nhất, màn lớn lấy
 * theo diện tích, vì tính theo bề ngang thì iPad nằm ngang chỉ còn thấy một dải thấp.
 */
export function fitPixels(
  cssW: number,
  cssH: number,
): { zoom: number; width: number; height: number } {
  const big = Math.min(cssW, cssH) >= PAD_SIDE;
  const zoom = Math.max(1, Math.round(big ? Math.sqrt((cssW * cssH) / PAD_AREA) : cssW / TARGET_W));
  return { zoom, width: Math.ceil(cssW / zoom), height: Math.ceil(cssH / zoom) };
}
