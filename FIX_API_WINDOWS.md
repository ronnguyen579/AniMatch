# AniMatch 2.1 Fixed — sửa Failed to fetch trên Windows

## Lỗi đã sửa trong SOURCE

1. Vite chuyển mọi `/api/*` tới `http://127.0.0.1:3001` bằng **same-origin proxy**. Frontend không còn gọi URL tuyệt đối localhost:3001 từ trình duyệt, nên tránh được lỗi CORS, localhost IPv4/IPv6 và cấu hình VITE_API_URL cũ.
2. Vite bật `strictPort: true`: nếu bản cũ chiếm 5173 thì báo lỗi **thật**, không âm thầm chạy 5174.
3. Trailer và poster enrichment dùng `/api/...` giống frontend chính.
4. Backend mặc định bind `127.0.0.1:3001`, báo lỗi rõ nếu cổng bị chiếm.
5. Lỗi API trong giao diện ghi rõ endpoint và nguyên nhân thay vì chỉ `TypeError: Failed to fetch`.

## Cách chạy từ ZIP bản vá (PowerShell)

**Đóng terminal Vite cũ và backend AniMatch cũ bằng Ctrl+C trước.** Giữ Docker Desktop/PostgreSQL đang chạy; không cần tắt Docker.

Giải nén ZIP vào **thư mục MỚI**, không mở cửa sổ terminal trong bản 2.0/2.1 cũ nữa.

PowerShell trong thư mục `AniMatch-2.1-Fixed`:

```powershell
Copy-Item .env.example .env  # chỉ lần đầu; nếu đã có .env thì giữ file cũ
npm install
npm run db:init
npm run dev
```

`npm run db:import` chỉ cần khi database chưa có anime. Nếu API log `Engine initialized` với `12156`, không cần nhập lại.

- Web mới: http://127.0.0.1:5173/
- API trực tiếp: http://127.0.0.1:3001/api/health
- API thông qua proxy: http://127.0.0.1:5173/api/health

**Cả 2 health URL phải trả JSON.** Nếu Vite báo cổng 5173 đang bị chiếm, đừng mở 5174 vì đó có thể là phiên cũ. Dừng Vite cũ bằng Ctrl+C hoặc kiểm tra PID `Get-NetTCPConnection -LocalPort 5173 -State Listen`.

## Test kết nối bằng một lệnh

```powershell
Invoke-RestMethod http://127.0.0.1:5173/api/health
```

Nếu lệnh này thất bại nhưng `http://127.0.0.1:3001/api/health` thành công, hãy kiểm tra Vite terminal. Nếu cả hai thất bại, hãy kiểm tra API terminal. Cổng 5432 Docker PostgreSQL không liên quan trực tiếp tới lỗi cổng 3001.

## Lưu ý

Bản này là **bản vá theo phân tích mã nguồn**. Chưa thể xác thực hoàn toàn trên máy Windows của bạn; cần cài npm và PostgreSQL để kiểm thử end-to-end. Build production cần reverse proxy `/api` (ví dụ Nginx), hoặc điều chỉnh theo host production; Vite proxy chỉ hoạt động khi chạy dev server.
