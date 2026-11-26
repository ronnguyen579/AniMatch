# AniMatch 2.2 — AniList GraphQL · YouTube Embed · Taste Taxonomy

## Những gì đã triển khai

### 1) AniList franchise graph — khóa anime chưa xem prerequisite
- `apps/api/src/anilist.ts` gửi truy vấn GraphQL `Media(idMal: ..., type: ANIME)` tới `https://graphql.anilist.co` và đọc `relations.edges` cùng `relationType=PREQUEL`.
- Đối chiếu các cạnh với MyAnimeList ID thật, không đối chiếu tên phim mơ hồ.
- API `/api/recommendations` lấy nhóm ứng viên, kiểm tra quan hệ từ AniList **trước khi trả deck**: anime có PREQUEL chưa được đánh dấu Watched sẽ bị loại. Root của franchise trong CSV vẫn được kiểm tra bổ sung để tránh bỏ sót mùa đầu ở chuỗi dài.
- Nếu AniList lỗi, có thể dùng dữ liệu `prereq_id`/`entry_id` từ CSV để kiểm tra dự phòng; phản hồi có `franchise.status=partial` và mô tả cảnh báo. **Không tuyên bố kết quả đã xác minh nếu AniList không phản hồi.**
- Cache quan hệ 7 ngày trong `anilist_relation_cache` ở PostgreSQL (tiết kiệm số request); một số MAL ID không mapping được sẽ dùng CSV.
- `GET /api/franchise/:id` (cần Bearer token) để xem phần cần xem trước. Trang chi tiết anime hiển thị trạng thái khóa.
- `POST /api/franchise/external-watched` lưu MAL ID đã xem cho anime không nằm trong CSV, tránh khóa mãi mãi; lưu vào `external_watched`.
- Quan hệ `PREQUEL` là cạnh theo API, không khẳng định thứ tự xem của tất cả ngoại truyện/nhánh song song là tuyệt đối. Khi cần, kiểm tra đồ thị và xác nhận thủ công ngoại lệ.

### 2) Trailer YouTube nhúng trực tiếp
- Endpoint vẫn là `GET /api/anime/:id/media`.
- **Nếu cấu hình `YOUTUBE_API_KEY`**, backend dùng YouTube Data API v3 `search.list` để tìm `"<title> <year> anime official trailer"`, `order=relevance`, `type=video`, `videoEmbeddable=true`, `maxResults=1`, `safeSearch=strict`, rồi dùng **kết quả đầu tiên**.
- Frontend tự render **iframe YouTube** trong trang anime/swipe. Nhấn Play bên trong iframe, không cần mở tab YouTube.
- Không có key, bị giới hạn quota hay tìm không thấy: dùng trailer ID Jikan/MyAnimeList nếu có. Nếu không có thì hiển thị lý do.
- Metadata đã lấy thành công được cache PostgreSQL 14 ngày trong `anime_media_cache`. Lưu ý YouTube có quyền ngăn nhúng/phát theo vùng ở một số video dù video được tìm thấy.
- `large_image_url` trên Jikan vẫn là ảnh nguồn ưu tiên (độ phân giải gốc không cam kết Full HD).

### 3) Personalization: Genres + Themes + Demographics
- Dataset gốc chứa **21 genres**, **52 themes**, **5 demographics** (đếm trên CSV nguồn trước khi lọc mục nội dung nhạy cảm). UI cũ chỉ hiện genres, còn themes bị lưu là `[]`.
- Onboarding mới chia bốn nhóm: `Genres`, `Themes / Story Motifs`, `Demographics`, `Visual Vibe Vocabulary`; lựa chọn themes và demographics được lưu trong PostgreSQL profile.
- Engine TypeScript đưa cả ba lớp nội dung vào TF-IDF và user vector, bên cạnh visual tags và feedback.
- Trang Profile cho chỉnh Genres, Themes, Demographics và Artstyles. Bản này **không tự bịa thêm thể loại** ngoài các nhãn có dữ liệu anime tương ứng.
- Trường `demographics` của anime được import từ CSV qua `npm run db:import`; database cũ được migration bằng `npm run db:init` và backend tự bổ sung schema tối thiểu.

## Cài đặt / cập nhật trên Windows

1. Dừng terminal frontend/backend cũ bằng `Ctrl+C`. **Không tắt Docker PostgreSQL** đang chạy ở cổng 5432.
2. Giải nén toàn bộ ZIP vào thư mục mới; giữ lại `.env` cũ. Nếu chưa có, copy `.env.example` thành `.env`.
3. (Khuyến nghị để có YouTube search) vào Google Cloud Console → tạo project, bật **YouTube Data API v3**, tạo API key với hạn chế phù hợp và thêm vào `.env` của **backend root**:

   ```env
   YOUTUBE_API_KEY=YOUR_API_KEY_HERE
   ```

   Giữ key **chỉ phía server**. Không đặt trong biến `VITE_*`, không commit key lên GitHub. YouTube `search.list` tiêu tốn 100 quota units/lần, quota mặc định có giới hạn.
4. Chạy PowerShell tại thư mục gốc:

   ```powershell
   npm install
   npm run db:init
   npm run db:import
   npm run dev
   ```

5. Mở **đúng** `http://127.0.0.1:5173`. Lệnh `npm run dev` mở cả frontend + API; **không chạy backend trùng cổng 3001** ở terminal khác.

6. Kiểm tra:
   - `http://127.0.0.1:5173/api/health` → JSON `ok:true`
   - `http://127.0.0.1:5173/api/options` → JSON gồm `genres`, `themes`, `demographics`, `artstyles`
   - Onboarding: chọn theme → tạo profile → Profile editor có theme vừa chọn
   - Swipe một anime → trailer xuất hiện trong iframe (nếu metadata có video)
   - Mở chi tiết sequel → franchise box hiện những phần còn cần xem

## Kiểm thử thực tế / giới hạn

- **Đã kiểm tra**: cú pháp TS/TSX các file cập nhật, type-check engine độc lập, unit smoke test với mock AniList PREQUEL graph/YouTube first result, và ZIP integrity.
- **Chưa xác nhận**: full production build, giao tiếp thật với PostgreSQL và APIs từ máy Windows do môi trường tạo ZIP không truy cập được npm registry cũng như API bên ngoài. Không nên hiểu mock test là xác nhận nguồn AniList/YouTube đang khả dụng.
- Khi API ngoài lỗi, kết quả vẫn có thể sử dụng dataset dự phòng nhưng sẽ không hoàn hảo. Sai lệch của `franchise_sorted_mal_ids` từ CSV vẫn có thể tạo khóa bảo thủ. Một số phim không có poster HD/trailer embeddable.
- Benchmark cũ chưa chứng minh engine TypeScript tương đương hoàn toàn với Python MVP; cần golden tests và đo nhiều seeds trước final.
