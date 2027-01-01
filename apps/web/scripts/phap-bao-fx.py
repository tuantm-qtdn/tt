"""Chép hình 8 pháp bảo thành lưới điểm ảnh cho hiệu ứng tự vẽ: python3 scripts/phap-bao-fx.py (chạy ở apps/web)."""
from PIL import Image

MON = "phi-kiem-hap loi-cong-an hong-lo tu-kim-ho-lo chieu-yeu-kinh linh-lung-thap phien-thien-an ngu-hanh-ky".split()
KY = "abcdefghijklmnopqrstuvwxyz"
out = [
    "// Sinh bởi scripts/phap-bao-fx.py từ art/tu-ve/vat-pham, đừng sửa tay.",
    "export const HINH = {",
]
for m in MON:
    im = Image.open(f"art/tu-ve/vat-pham/{m}.png").convert("RGBA")
    mau = {}
    rows = []
    for y in range(32):
        r = ""
        for x in range(32):
            c = im.getpixel((x, y))
            if c[3] < 128:
                r += "."
            else:
                r += mau.setdefault("#%02x%02x%02x" % c[:3], KY[len(mau)])
        rows.append(r)
    out.append(f'  "{m}": {{\n    mau: {{')
    out += [f'      {k}: "{h}",' for h, k in mau.items()]
    out.append("    },\n    hang: [")
    out += [f'      "{r}",' for r in rows]
    out.append("    ],\n  },")
out.append("};")
open("fx/tt/_phap-bao-hinh.js", "w").write("\n".join(out) + "\n")
