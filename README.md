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
```

## Cấu trúc

- `apps/web`: giao diện (React, Phaser)
- `apps/api`: backend (Fastify)
- `packages/shared`: luật chơi, dữ liệu game, hợp đồng API, dùng chung cho cả hai
