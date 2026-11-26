# AniMatch 2.3 — Mode-First, Auto-Pivot, Dual Radar & Library State

## Các thay đổi

- **Eye-Candy First:** click mode là tạo profile và vào Swipe ngay; không xuất hiện bước chọn tag thủ công. Độ dài mặc định `all`, có thể đổi trong Preferences.
- **Content First:** chọn Genres ở onboarding, bộ máy tiếp tục học Genres/Themes từ tương tác.
- **Lapsed User:** tìm kiếm anime đã xem trong catalog, chọn Genres trước kia và Genres muốn thử. Anime được chọn được lưu thành `watched` với `source='onboarding'` để không kích hoạt Auto-Pivot do dữ liệu nhập ban đầu.
- **Không có Visual Vibe Vocabulary picker:** hệ thống học Visual Tags qua Like/Pass, hiển thị ở tab `Visual Vibe Radar` cạnh `Genre Radar`.
- **Radar có điểm âm:** `Like` tăng score genre/visual tag; `Pass` tạo tín hiệu âm, giảm điểm các trục. Đồ thị hiện tối đa 12 trục nổi bật để không vỡ layout; điểm/label vẫn xem được qua aria-label.
- **Auto-Pivot:** 3 lần `Pass` liên tục hoặc 3 lần `Watched` liên tục từ tương tác thật sẽ mở rộng mức điểm tối thiểu, tăng diversity (MMR lambda 0.57), giảm trọng số content match và boost hidden gems có score >= 7.7 và popularity rank >= 2500. Không bảo đảm mọi đề xuất đều là hidden gem.
- **Không đề xuất anime chưa công chiếu:** chặn `Not yet aired` / `Upcoming`, chặn `aired_from` sau ngày hiện tại. Anime không có ngày công chiếu hợp lệ cũng không được đề xuất (bảo thủ).
- **Length Preference:** `all`, `one` (1 ep), `short` (2–12), `medium` (13–26), `long` (27–52), `epic` (53+).
- **My Library:** màu tiêu đề poster trắng, thêm Passed, các nút `Back to deck`, `Pass`, `Like` tùy tình huống. `Back to deck` xóa hành động cũ và đưa anime vào trạng thái chờ tới khi có ít nhất 3 swipe mới; sau đó anime quay lại pool và được xếp hạng, **không nhất thiết hiện ngay**.
- **Watchlist:** sửa request POST JSON không body bằng `body:'{}'`; đồng thời helper fetch không áp đặt content-type JSON khi không có body.

## Cài đặt trên Windows

1. Dừng terminal AniMatch API/frontend cũ bằng `Ctrl+C`, **không tắt PostgreSQL trong Docker**.
2. Giải nén ZIP vào một thư mục mới. Sao chép lại **file `.env` của AniMatch 2.2** (nếu cần).
3. Trong thư mục gốc chạy:

```powershell
npm install
npm run db:init
npm run db:import
npm run dev
```

**Quan trọng:** chạy lại `npm run db:import` lần này để điền `episodes`, `status`, `aired_from` cho 12.156 anime. Script import dùng upsert, không xóa profiles/interactions/watchlist; vẫn nên backup database trước migration.

4. Mở URL frontend in trong terminal (thường `http://127.0.0.1:5173`) và tạo profile mới nếu muốn trải nghiệm onboarding được thay đổi. Profile cũ vẫn đăng nhập bằng token đã lưu.

## Test nhanh

- `/api/health` có `ok: true`.
- `/api/options` trả Genre/Theme.
- Chọn Eye-Candy → trực tiếp Swipe.
- Chọn Content → Genres, không thấy chọn artstyle.
- Chọn Lapsed → gõ 2 ký tự trong tìm anime đã xem; nhập được item.
- Quẹt 3 Pass liên tiếp → thấy banner Auto-Pivot, log `/api/recommendations` trả `pivot.active=true`.
- Quẹt Like/Pass → chuyển tab Genre/Visual Vibe radar.
- Add Watchlist, vào Library và Remove Watchlist.
- Liked → Pass hoặc Back to deck; Passed → Like hoặc Back to deck. Back to deck phải có độ trễ >= 3 tương tác mới.
- Thử anime chưa phát hành trong CSV → không có trong `/api/recommendations`.

## Giới hạn xác nhận

- Đã kiểm tra cú pháp các file TS/TSX thay đổi và type-check engine TypeScript độc lập, chạy smoke test engine cho anime chưa phát hành và độ dài.
- Chưa thực hiện được `npm install` và chưa kiểm thử tích hợp frontend/API/PostgreSQL trong môi trường xây dựng này; **không khẳng định phiên bản này đã chạy end-to-end trên Windows**.
- Visual tags trong dataset còn thưa nên Visual Radar phản ánh tín hiệu nhãn hiện có, không phải đánh giá thị giác bằng computer vision.
- Anime không có `aired_from` sẽ không được recommend để tránh đưa anime tương lai lên deck. Nếu quá nhiều anime cũ bị thiếu thông tin, nên bổ sung dữ liệu phát hành từ nguồn đáng tin cậy.
- Requeue trì hoãn theo ít nhất 3 swipe, sau đó còn phụ thuộc thứ hạng; chưa có thuật toán đảm bảo mỗi item requeue được hiển thị trong số N lượt cụ thể.
