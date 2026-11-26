# AniMatch 2.4 — Full Detail & Recommendation Quality

## Những gì đã thay đổi

- **Kéo thẻ xuống (hoặc bấm `↓ Xem chi tiết` / phím `ArrowDown`)** mở màn hình chi tiết toàn viewport, có scroll, synopsis KHÔNG `slice`, Why This Match, studio, type, episodes, release date, trailer YouTube nhúng và AniList franchise guard. Kéo trái/phải vẫn là Pass/Like; kéo lên là Watched.
- **Deck rating:** cấm rating `null`/NaN trong mọi tình huống, ưu tiên rating **>=8**. Nếu pool sau lọc quá nhỏ, mở rộng xuống mức **>=7**, nhưng áp penalty mạnh cho các anime **<8**. Khác với cấm tuyệt đối `<8`: mức thấp chỉ là dự phòng.
- **Độ dài là hard filter:** `All-length` không giới hạn; `one` chỉ anime loại **Movie có đúng 1 tập**; `short` 2–12; `medium` 13–26; `long` 27–52; `epic` từ 53 tập. Pivot chỉ được nới ranking, **không được nới số tập**, tình trạng phát hành, hay cấm N/A.
- **Visual radar:** chỉ dùng danh sách visual *style* được curate (màu sắc, kiểu tô/vẽ, lineart, ánh sáng...); bỏ các nhãn vật thể/người/quần áo như `weapon`, `shirt`, `pants`, `copyright_name`. Trục có score <=0 tự biến mất khỏi radar. Lịch sử Like/Pass được giữ để nó có thể xuất hiện lại sau này khi người dùng Like.
- **My Library — Pick 1 Tonight:** chọn từ *Liked chưa đưa vào Watchlist*, xét rating, mức khớp genre và một thành phần biến đổi theo ngày, có nút `Pick another` và `Add to Watchlist`.
- Không thay đổi cấu trúc database so với 2.3, không cần xóa dữ liệu hay import lại nếu dữ liệu 2.3 đã nhập đầy đủ.

## Cập nhật từ 2.3 trên Windows

1. Đóng riêng terminal frontend/backend cũ bằng `Ctrl+C`, **giữ PostgreSQL Docker đang chạy**.
2. Giải nén source 2.4 sang thư mục riêng.
3. **Sao chép file `.env` từ bản 2.3 đang kết nối database thành công** sang thư mục gốc 2.4. Không đăng công khai `DATABASE_URL` hay `YOUTUBE_API_KEY`.
4. Chạy trong thư mục gốc:

```powershell
npm install
npm run db:init
npm run dev
```

5. Truy cập địa chỉ Vite thông báo, mặc định `http://127.0.0.1:5173`.
6. Dùng một profile cũ để kiểm tra các thay đổi. Nếu PostgreSQL vẫn dùng volume cũ, lịch sử sẽ còn nguyên.

## Checklist test tay

- Swipe down mở detail; đọc synopsis tới cuối và phát được trailer khi API tìm thấy video.
- Chọn `1 tập`, đảm bảo deck chỉ gồm Movie 1 tập; 3 Pass để bật Pivot vẫn giữ đúng filter.
- Không có anime rating N/A; anime dưới 8 chỉ nên xuất hiện khi pool chất lượng cao không đủ rộng.
- Like/Pass thay đổi cả Genre Radar và Visual Vibe Radar; không còn trục vật thể như `gun`, `shirt`, `boots`.
- My Library có Pick 1 Tonight; Pick another; Add to Watchlist không gửi request body rỗng sai Content-Type.

## Kiểm thử và giới hạn

Đã chạy smoke test cho engine TypeScript (rating N/A, movie 1 tập, unpublished, visual whitelist, Pivot) và kiểm tra parse TS/TSX. Chưa kiểm thử end-to-end trên Windows/Chrome + PostgreSQL vì môi trường đóng gói không có npm dependencies. Trailer nhúng phụ thuộc YouTube video cho phép embed. AniList và Jikan phụ thuộc khả dụng API bên ngoài.
