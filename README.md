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

Giao diện:

```bash
pnpm dev:web      # http://localhost:5173, xem UI kit ở /dev/ui
```

Hiệu ứng pixel (pixelfx, MIT, ghim theo commit):

```bash
pnpm bake:fx      # xuất sprite sheet vào apps/web/public/fx, xem ở /dev/fx
```

Thêm hoặc đổi màu hiệu ứng trong `packages/shared/src/data/fx-manifest.ts` rồi bake lại và commit. CI báo đỏ nếu quên bake.

Sửa `apps/api/src/db/schema.ts` thì chạy `pnpm db:generate` để tạo migration mới.

## Cấu trúc

- `apps/web`: giao diện (React, Phaser)
- `apps/api`: backend (Fastify)
- `packages/shared`: luật chơi, dữ liệu game, hợp đồng API, dùng chung cho cả hai
