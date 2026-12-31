# Tu Tiên Survivors (tên tạm)

Game tu tiên roguelite kiểu survivors, chạy trên web, giao diện dọc kiểu mobile. Mỗi người chơi một tài khoản Google, có bảng xếp hạng.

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

API nằm dưới `/api/v1`. Người chơi đăng nhập bằng Google (`GET /api/v1/auth/google`), nhận cookie phiên 30 ngày. Khi chưa có OAuth client thì vào bằng `POST /api/v1/auth/login` với mật khẩu trong `APP_PASSWORD`: mật khẩu này chỉ mở hồ sơ gốc (`players.account_id` rỗng) và hết tác dụng khi hồ sơ đó đã nối Gmail.

Mỗi request chạy trong phiên của người gọi (`apps/api/src/session.ts`). Service lấy hồ sơ qua `lockPlayer(tx)` hoặc `.where(ownPlayer())`; đọc bảng `players` mà thiếu điều kiện này thì test báo đỏ. Test của API cần Postgres: có `DATABASE_URL` thì chạy, không có thì bỏ qua (CI luôn có).

Giao diện:

```bash
pnpm dev:web      # http://localhost:5173, xem UI kit ở /dev/ui
```

Web gọi API qua proxy `/api` của Vite, nên cần chạy cả `pnpm dev:api`. Mở `/run?practice` để chơi thử một trận không cần đăng nhập, không lưu gì; thêm `&gioi=<mã giới>` để thử giới khác, `&tusi=<mã tu sĩ>&bo` để mặc đủ ngoại trang của một tu sĩ, `&hao=<mã hào quang>` để bật hào quang.

iPad và màn máy tính có bố cục riêng qua hai tiền tố Tailwind khai ở `apps/web/src/styles/index.css`: `pad:` cho cả dọc lẫn ngang, `ngang:` khi nằm ngang (thanh tab bên trái, màn chia hai cột bằng `split` và `STAGE` trong `Screen.tsx`). Lớp không có tiền tố là của điện thoại.

Hiệu ứng pixel (pixelfx, MIT, ghim theo commit):

```bash
pnpm bake:fx      # xuất sprite sheet vào apps/web/public/fx, xem ở /dev/fx
```

Thêm hoặc đổi màu hiệu ứng trong `packages/shared/src/data/fx-manifest.ts` rồi bake lại và commit. Hiệu ứng tự vẽ nằm ở `apps/web/fx/tt/*.js`, khai báo trong `own-fx.ts`; `pnpm bake:fx --only <mã,...>` chỉ xuất vài cái cho nhanh. CI báo đỏ nếu quên bake.

Hình màn trận (32×32, CC0; nguồn từng file ghi ở `apps/web/public/sprites/CREDITS.md`):

```sh
pnpm bake:sprites   # ghép apps/web/art thành atlas ở apps/web/public/sprites, xem ở /dev/sprites
```

Thêm hoặc đổi hình trận trong `apps/web/src/game/sprite-manifest.ts`, vật phẩm trong `item-manifest.ts`, icon khác trong `icon-sheets.ts` cùng thư mục, rồi bake lại và commit. CI cũng báo đỏ nếu quên bake.

## App Android

`android/` đóng gói bản web thành APK (Trusted Web Activity: mở game bằng Chrome, toàn màn hình). App luôn chạy bản đang deploy, nên sửa game không cần build lại; chỉ build lại khi đổi tên, icon hoặc địa chỉ web, và nhớ tăng `versionCode`.

```bash
cd android && gradle assembleRelease -PkeystoreProps=<đường dẫn tới keystore.properties>
```

Khóa ký không nằm trong repo. Vân tay của nó ở `apps/web/public/.well-known/assetlinks.json`; sai vân tay thì app vẫn chạy nhưng hiện thanh địa chỉ.

## Cẩm nang

```bash
pnpm cam-nang <thư mục>   # dựng trang cẩm nang từ dữ liệu và hình của game
```

Số liệu, câu chữ và hình đều lấy từ code, nên game đổi gì thì chạy lại lệnh trên rồi đăng cả thư mục đè lên artifact "Cẩm nang tu tiên" (mã `00469519-7b54-45bd-a68c-11d53aec7f6d`, giữ nguyên đường dẫn). Thêm loại nội dung mới thì viết thêm mục trong `apps/web/scripts/cam-nang`. Lối dẫn hỏng hoặc thiếu hình thì lệnh báo lỗi ngay.

Sửa `apps/api/src/db/schema.ts` thì chạy `pnpm db:generate` để tạo migration mới.

## Bản chạy thật

Một web service trên Render (Frankfurt) phục vụ cả web lẫn API, dữ liệu nằm ở Supabase (project `tutien`).

Render **tự deploy** mỗi khi có commit mới trên `main`, nên merge xong không cần bấm gì. Bản mới lên sau vài phút; xem tiến độ ở mục Events của service `tutien`.

Sau khi deploy, kiểm tra `/health` trả 200 và `POST /api/v1/dev/grant` trả 404. Nếu bản deploy lỗi thì Render giữ nguyên bản đang chạy.

Database dùng tài khoản riêng `tt_api`, cũng là chủ của mọi bảng. Migration không được `GRANT` cho `anon` hay `authenticated`, để khóa API công khai của Supabase không đọc được dữ liệu game.

- Build: `pnpm install --frozen-lockfile --prod=false && pnpm --filter @tt/web build`
- Start: `pnpm db:migrate && pnpm --filter @tt/api start` (chạy migration rồi mới mở server)
- Biến môi trường: `DATABASE_URL`, `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` (xem dưới), `APP_PASSWORD` (mật khẩu mở hồ sơ gốc, ít nhất 8 ký tự; bỏ được sau khi hồ sơ đó đã nối Gmail) và `NODE_ENV=production` (cookie chỉ gửi qua https), đặt trên Render, không commit. Dùng chuỗi Session pooler (cổng 5432) của Supabase, vì Render không nối được địa chỉ IPv6 của kết nối trực tiếp.

### Giữ cho giao diện nhanh

Người chơi ở xa máy chủ và gói Render rất ít CPU, nên bớt số lần gọi là chính:

- Lệnh từ giao diện dùng `act()` của `useGame()`: server trả kết quả kèm hồ sơ (và túi đồ) mới trong cùng một lần gọi. Đừng gọi `api("POST")` rồi `refresh()`.
- Hình, tiếng trong `public` lấy địa chỉ qua `assetUrl("sprites/...")`: địa chỉ có hash nội dung nên trình duyệt giữ mãi, đổi hình thì tự tải bản mới.

### Đăng nhập Google

Tạo OAuth client loại Web application trong [Google Cloud](https://console.cloud.google.com/auth/clients), Authorized redirect URI là `<địa chỉ game>/api/v1/auth/google/callback`. Trên Render địa chỉ game lấy từ `RENDER_EXTERNAL_URL`; dùng tên miền riêng thì đặt thêm `PUBLIC_URL`. Khi chạy ở máy, địa chỉ là `http://localhost:5173`.

Game chỉ xin quyền `openid email`. Trang quyền riêng tư để khai với Google là `/rieng-tu.html`.

### Bảng xếp hạng

Ba bảng: cảnh giới, tầng tháp, thời gian sống ở Vô tận. Trận chạy trên máy người chơi, server chỉ kiểm kết quả có hợp lý không (`validateRunResult`) và không dài hơn thời gian thật từ lúc vào trận. Trận có nút tăng tốc nên kết quả gửi hai số: `survivedSec` là đồng hồ trận (mốc đợt yêu thú), `playSec` là giây thật; server chặn `playSec` theo giờ thật và đồng hồ trận không quá 2 lần `playSec` (`packages/shared/src/data/tempo.ts`). Leo tháp còn phải tốn ít nhất bằng thời gian yêu thú ra hết (`towerMinSec`). Cách này chặn số bịa rõ ràng, không chặn được người cố tình gian lận tinh vi. File save có chữ ký theo tài khoản nên không sửa tay để tăng hạng được.

Phần thưởng rút bằng `runs.reward_seed`, chỉ server biết; không gửi cột này cho client dưới bất kỳ dạng nào. Số yêu cầu mỗi phút bị giới hạn theo địa chỉ và theo tài khoản (`apps/api/src/rate-limit.ts`), đếm trong bộ nhớ nên chỉ đúng khi chạy một máy chủ.

## Cấu trúc

- `apps/web`: giao diện (React, Phaser)
- `apps/api`: backend (Fastify)
- `packages/shared`: luật chơi, dữ liệu game, hợp đồng API, dùng chung cho cả hai
