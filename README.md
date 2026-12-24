# Tu Tiên Survivors (tên tạm)

Game tu tiên roguelite kiểu survivors, chạy trên web, giao diện dọc kiểu mobile, một người chơi.

Tài liệu thiết kế và kiến trúc: xem project thread trên Claude (sẽ export vào `docs/`).

## Chạy

Cần Node 22 trở lên và pnpm 10 (`corepack enable`).

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
```

Backend và database:

```bash
cp .env.example .env
pnpm db:up        # Postgres qua Docker Compose
pnpm db:migrate   # chạy lại nhiều lần vẫn an toàn
pnpm dev:api      # http://localhost:3000/health
```

API nằm dưới `/api/v1`. Đăng nhập bằng `POST /api/v1/auth/login` với mật khẩu trong `APP_PASSWORD`, nhận cookie phiên 30 ngày. Test của API cần Postgres: có `DATABASE_URL` thì chạy, không có thì bỏ qua (CI luôn có).

Giao diện:

```bash
pnpm dev:web      # http://localhost:5173, xem UI kit ở /dev/ui
```

Web gọi API qua proxy `/api` của Vite, nên cần chạy cả `pnpm dev:api`. Mở `/run?practice` để chơi thử một trận không cần đăng nhập, không lưu gì; thêm `&gioi=<mã giới>` để thử giới khác.

Hiệu ứng pixel (pixelfx, MIT, ghim theo commit):

```bash
pnpm bake:fx      # xuất sprite sheet vào apps/web/public/fx, xem ở /dev/fx
```

Thêm hoặc đổi màu hiệu ứng trong `packages/shared/src/data/fx-manifest.ts` rồi bake lại và commit. CI báo đỏ nếu quên bake.

Hình màn trận (32×32, CC0; nguồn từng file ghi ở `apps/web/public/sprites/CREDITS.md`):

```sh
pnpm bake:sprites   # ghép apps/web/art thành atlas ở apps/web/public/sprites, xem ở /dev/sprites
```

Thêm hoặc đổi hình trận trong `apps/web/src/game/sprite-manifest.ts`, vật phẩm trong `item-manifest.ts`, icon khác trong `icon-sheets.ts` cùng thư mục, rồi bake lại và commit. CI cũng báo đỏ nếu quên bake.

Sửa `apps/api/src/db/schema.ts` thì chạy `pnpm db:generate` để tạo migration mới.

## Bản chạy thật

Một web service trên Render (Frankfurt) phục vụ cả web lẫn API, dữ liệu nằm ở Supabase (project `tutien`).

Render **chưa tự deploy** khi merge vào `main`, vì service được tạo từ link repo công khai. Mỗi lần merge phải vào service `tutien` trên Render, bấm Manual Deploy → Deploy latest commit. Muốn tự động thì nối tài khoản GitHub cho service trong Settings.

Sau khi deploy, kiểm tra `/health` trả 200 và `POST /api/v1/dev/grant` trả 404. Nếu bản deploy lỗi thì Render giữ nguyên bản đang chạy.

Database dùng tài khoản riêng `tt_api`, cũng là chủ của mọi bảng. Migration không được `GRANT` cho `anon` hay `authenticated`, để khóa API công khai của Supabase không đọc được dữ liệu game.

- Build: `pnpm install --frozen-lockfile --prod=false && pnpm --filter @tt/web build`
- Start: `pnpm db:migrate && pnpm --filter @tt/api start` (chạy migration rồi mới mở server)
- Biến môi trường: `DATABASE_URL`, `APP_PASSWORD` (mật khẩu vào game, ít nhất 8 ký tự; rỗng hoặc ngắn hơn thì server vẫn chạy nhưng không đăng nhập được) và `NODE_ENV=production` (cookie chỉ gửi qua https), đặt trên Render, không commit. Dùng chuỗi Session pooler (cổng 5432) của Supabase, vì Render không nối được địa chỉ IPv6 của kết nối trực tiếp.

## Cấu trúc

- `apps/web`: giao diện (React, Phaser)
- `apps/api`: backend (Fastify)
- `packages/shared`: luật chơi, dữ liệu game, hợp đồng API, dùng chung cho cả hai
