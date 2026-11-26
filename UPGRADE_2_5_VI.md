# AniMatch 2.5 — Franchise Ancestry, Three-Channel Taste & Curator Reasons

Bản vá tiếp nối từ AniMatch 2.4 (đã giữ toàn bộ dataset, schema, các chức năng swipe, Movie filter, Auto-Pivot, API media, My Library).

## 1. Franchise gate

- Khi trả **GET /api/recommendations**, kiểm tra prerequisite **trước** khi gửi anime cho frontend.
- Truy vấn AniList PREQUEL theo MAL ID và cố gắng lần theo các ancestor ở tối đa 5 lớp đối với các phần nằm trong dataset.
- Luôn kết hợp prerequisite từ CSV; **không bỏ kiểm tra CSV** chỉ vì AniList trả danh sách rỗng.
- Sửa lỗi dữ liệu CSV phân tách Bleach gốc (MAL `269`) khỏi Bleach: Sennen Kessen-hen (`41467`): khôi phục quan hệ thông qua tiền tố tên **chính xác** (`Bleach:`) nếu có entry Bleach trong dataset. Các phần `Bleach: Sennen Kessen-hen - ...` cũng yêu cầu phần `41467`.
- Anime mang dấu hiệu season 2/3 nhưng không truy vấn xác minh được tiền truyện sẽ bị chặn tạm thay vì giả định là entry-level. Chính sách này bảo thủ và có thể ẩn một số anime độc lập có tên giống season.
- Các tiền truyện không có MAL ID hoặc API chưa xác nhận có thể khiến một sequel bị khóa; không nên bấm "Đã xem" nếu chưa thực sự xem.

**Giới hạn:** AniList GraphQL không cam kết có mọi quan hệ xem trước, title-prefix matching là quy tắc bảo thủ, các ancestor ngoài dataset chưa được truy vấn đệ quy bằng cache. Muốn bảo đảm đầy đủ phải bổ sung một bảng franchise đã được curated/validated.

## 2. Trọng số recommendation theo mode

| Mode | Genres | Themes | Visual |
|---|---:|---:|---:|
| Eye-Candy First | 15% | 15% | 70% |
| Content First | 48% | 42% | 10% |
| Lapsed User | 38% | 37% | 25% |

Engine học tín hiệu từ **các quyết định mới nhất** của từng anime: Like tăng, Pass giảm, Watched có ảnh hưởng nhẹ. Tín hiệu onboarding được giữ lại. Nếu không có dữ liệu style, Visual là **không có bằng chứng** chứ không tự gán điểm giả. Hệ thống vẫn có quality score và một phần similarity mô tả độc lập.

## 3. Radar & curator

- Radar có 3 tab gọn trong cùng một panel: Genre, Theme, Visual.
- Genre/Theme/Visual học từ Like/Pass thực; trục bị giảm về 0 hoặc âm được ẩn.
- Visual chỉ lấy tag nghệ thuật có ý nghĩa. Trong dataset hiện tại chỉ khoảng 1.933/12.156 anime (15,9%) có ít nhất một tag thuộc nhóm style/visual palette thông dụng đã rà soát; do đó radar có thể còn trống với anime chưa được gắn style. Nếu album anime vừa Like chưa có style tags, Radar sẽ hiện thống kê coverage thay vì hình đa giác vô căn cứ.
- Pick 1 Tonight có mục **Why choose this anime?**, dùng quality, sự phù hợp với hồ sơ và trọng số từng mode.

## 4. Chạy từ source mới

Giữ Docker PostgreSQL và file `.env` có **DATABASE_URL** hợp lệ của bản 2.4. Giải nén bản 2.5, mở PowerShell trong thư mục source:

```powershell
npm install
npm run db:init
npm run dev
```

Không cần `db:import` nếu đã nhập đủ 12.156 anime ở bản trước và không muốn thay đổi dữ liệu. Đóng terminal Vite/Fastify cũ trước khi chạy bản mới. Test API `http://127.0.0.1:5173/api/health`.

Chạy unit tests bằng `npm test` sau khi cài dependencies. **Chưa được kiểm chứng end-to-end với npm, trình duyệt và PostgreSQL thật** trong môi trường tạo source. Đã chạy smoke test module tính điểm và franchise offline; điều kiện trả kết quả AniList thực còn phụ thuộc mạng, API rate limit và dữ liệu bên thứ ba.
