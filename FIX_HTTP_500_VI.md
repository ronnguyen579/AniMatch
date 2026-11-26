# AniMatch 2.1 — HTTP 500 on onboarding

## Điều đã xác định trong source

Dòng `API chưa sẵn sàng: Error: API 500` trên trang onboarding chỉ được tạo bởi request `GET /api/options` trong `apps/web/src/main.tsx`. Không thể kết luận lỗi do PostgreSQL hay Docker nếu không có response/log chi tiết.

## Thay đổi

1. `/api/options` sử dụng danh sách tag được tính sẵn khi server khởi động, có xử lý dữ liệu không hợp lệ; không thực hiện query DB trong request.
2. Backend thực hiện migration an toàn `profiles.mode` khi startup để tránh HTTP 500 tại `POST /api/profile` nếu database được tạo từ AniMatch 2.0 cũ.
3. Bổ sung error handler có `path` và `code`, đồng thời ghi log exception vào terminal API.
4. Frontend gắn rõ đường dẫn lỗi thay vì chỉ hiện `API 500`.

## Chạy bản vá

Giữ container PostgreSQL (`docker ps`) chạy. Dừng các terminal Vite/API AniMatch cũ bằng Ctrl+C. Giải nén ZIP vào một thư mục mới, giữ cấu hình DATABASE_URL trùng với bản đang dùng (copy `.env` cũ nếu đã tùy biến, không public mật khẩu). Trong thư mục gốc:

```powershell
npm install
npm run db:init
npm run dev
```

Mở lần lượt:
- http://127.0.0.1:3001/api/health
- http://127.0.0.1:3001/api/options
- http://127.0.0.1:5173/api/options

Cả ba phải trả JSON. Nếu endpoint 3001 trả JSON mà 5173 trả 500, request đi sai tiến trình frontend/Vite proxy. Nếu cả hai trả 500, **sao chép phần lỗi trong terminal `[api]`**; không cần gửi lại màn hình toast chung chung.

## Giới hạn

Bản vá đã được kiểm tra tĩnh nhưng chưa thể xác thực end-to-end bằng PostgreSQL/Vite trên chính Windows của bạn. Không khẳng định mọi HTTP 500 đã được khắc phục nếu server đang chạy nhầm bản hoặc còn lỗi phát sinh khác.
