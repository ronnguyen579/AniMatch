# Lộ Trình Nâng Cấp & Phát Triển: Từ AniMatch đến Hệ Sinh Thái Musubi

Tài liệu này tổng hợp các hạng mục đã hoàn thiện gần đây, các ý tưởng nâng cấp đã thảo luận nhưng **chưa triển khai (bỏ dở)**, và **kế hoạch sẽ thực hiện** để phát triển **AniMatch** thành một đề tài nghiên cứu đa miền (Cross-Domain Recommender System) trong phạm vi văn hóa Nhật Bản mang tên **Musubi**.

---

## 1. Đã hoàn thành gần đây

### Kênh xem chính thống (Where to Watch · Official)
- **Backend ([`apps/api/src/streaming.ts`](apps/api/src/streaming.ts), [`apps/api/src/media.ts`](apps/api/src/media.ts), [`apps/api/src/server.ts`](apps/api/src/server.ts)):**
  - Tích hợp lấy dữ liệu kênh phát sóng bản quyền song song từ **AniList GraphQL** (`externalLinks` có `type: STREAMING`) và **MyAnimeList / Jikan `/full`**.
  - Chuẩn hóa, khử trùng lặp và sắp xếp ưu tiên theo ngôn ngữ: **Vietsub** (Muse Vietnam, Ani-One Vietnam, FPT Play, VieON, POPS) → **Vietsub / Engsub** (Netflix, Bilibili, iQIYI, Disney+, Prime Video) → **English** (Crunchyroll, Muse Asia, Ani-One Asia, HIDIVE...) → **Tiếng Nhật** (ABEMA, d Anime Store, U-NEXT, Niconico, DMM...).
  - Tự động làm mới `anime_media_cache` nếu bản ghi cũ chưa có `streamingLinks`.
- **Frontend ([`apps/web/src/components/SwipeExperience.tsx`](apps/web/src/components/SwipeExperience.tsx), [`apps/web/src/style.css`](apps/web/src/style.css)):**
  - Hiển thị thẻ kênh bản quyền kèm nhãn phân loại ngôn ngữ ngay trong phần **Anime Detail** (`AnimeDetailScreen`) và hàng nút tìm nhanh trên kênh chính thống.

### Làm phong phú phần Genres, Bộ lọc Khám phá (Mục 2.2) & Visual Tags cho Hentai
- **Trích xuất dữ liệu & Visual Radar cho Hentai ([`scripts/extract-visual-metadata.py`](scripts/extract-visual-metadata.py), [`scripts/import-anime.ts`](scripts/import-anime.ts), [`scripts/fetch-hentai.mjs`](scripts/fetch-hentai.mjs), [`packages/shared/src/index.ts`](packages/shared/src/index.ts)):**
  - Bổ sung cờ `--merge-emb` cho `scripts/extract-visual-metadata.py` để trích xuất SigLIP `visual_style_tags`, HSV `visual_palette_tags`, `visual_era` và gộp 768-dim float16 embeddings của `data/hentai.csv` (998 bộ: 975 có style tags, 986 có palette tags) vào `data/visual_embeddings.f16.bin` (tổng 13.138 embeddings) mà không ghi đè dữ liệu anime thường.
  - Tinh chỉnh `extractEnrichedThemes` hạ ngưỡng `rank >= 45`, bổ sung các motif sắc nét từ `Cast-Traits` (`rank >= 65`), mở rộng alias và tăng giới hạn tối đa lên 16 themes/anime, đồng thời chuẩn hóa `type` (`MOVIE` → `Movie`, `TV_SHORT` → `TV Short`).
  - Chuẩn hóa nhãn hiển thị Visual Radar (`formatVisualStyleTag`) và hiển thị thẻ Visual Style / Palette ngay trên `AnimeDetailScreen`.
- **Backend ([`apps/api/src/catalog.ts`](apps/api/src/catalog.ts), [`apps/api/src/server.ts`](apps/api/src/server.ts)):**
  - Tách bạch hoàn toàn SFW và NSFW themes trong `/api/options` (`popularThemes`, `nsfwThemes`, `popularNsfwThemes`, `types`, `nsfwTypes`, `years`).
  - Mở rộng `/api/anime` hỗ trợ lọc kết hợp `genre`, `theme`, `demographic`, `type`, `year` (năm cụ thể hoặc thập kỷ `2020s`..`1990s`/`classic`), `sort` (`score`, `popular`, `newest`, `title`) và phân trang.
- **Frontend ([`apps/web/src/main.tsx`](apps/web/src/main.tsx), [`apps/web/src/components/SwipeExperience.tsx`](apps/web/src/components/SwipeExperience.tsx), [`apps/web/src/style.css`](apps/web/src/style.css)):**
  - Nâng cấp bộ lọc **Discover** (Search + Genre + Theme + Demographic + Type + Year/Era + Sort + Quick Hot Themes + Pagination).
  - Đưa **Themes phổ biến** (có tìm kiếm nhanh và hỗ trợ nhóm 18+ Popular Themes khi bật NSFW Mode) và **Demographics** lên cả **Onboarding (`Intro`)** lẫn **Preferences (`ProfileEditor`)**.

---

## 2. Các nâng cấp đã bàn nhưng chưa triển khai (Tạm gác / Bỏ dở)

### 2.1. Nhúng Trailer / Preview cho Anime 18+ (Hentai)
* **Vấn đề:** YouTube cấm nội dung 18+, nên Jikan (`youtube_id`) và YouTube Search API không có trailer cho các bộ Hentai.
* **Phương án kỹ thuật dự kiến (chưa code):**
  1. Mở rộng type [`AnimeMedia`](packages/shared/src/index.ts) thêm `trailerVideoUrl: string | null` (link `.mp4`/`.webm` self-host hoặc Object Storage như Cloudflare R2 / Bunny.net) và `trailerEmbedUrl: string | null`.
  2. Tạo bảng PostgreSQL `custom_trailers` (hoặc file JSON map theo `mal_id`) để lưu nguồn video thay thế.
  3. Trong [`/api/anime/:id/media`](apps/api/src/server.ts), bỏ qua gọi `searchYouTubeFirst` khi `isNsfwAnime(anime)` là `true` để không lãng phí quota YouTube API.
  4. Cập nhật component [`Trailer`](apps/web/src/components/SwipeExperience.tsx) để ưu tiên render `<video controls poster={...}>` hoặc `<iframe>` ngoài YouTube trước khi fallback sang YouTube.

### 2.2. Làm phong phú phần Genres & Bộ lọc Khám phá *(Đã hoàn thành — xem Mục 1)*

---

## 3. Kế hoạch sẽ thực hiện: Đề tài nghiên cứu & Hệ sinh thái **Musubi**

Định hướng dài hạn để nâng cấp đồ án thành **đề tài nghiên cứu khoa học (Cross-Domain Recommender System)** nhưng vẫn giữ trọn phạm vi **văn hóa Nhật Bản**, lấy **AniMatch** làm nền tảng lõi đầu tiên.

### 3.1. Kiến trúc hệ sinh thái **Musubi (結び)**
> *"One taste. Every medium. Connected by culture."*

1. **AniMatch** *(Đã xây dựng)* — Nền tảng khám phá **Anime** (Content + Visual Embeddings + Franchise Graph).
2. **YomiMatch** *(Sẽ thực hiện tiếp)* — **Manga & Light Novel** (tận dụng AniList GraphQL và các cạnh `ADAPTATION` / `SOURCE` nối trực tiếp với Anime).
3. **OtoMatch** — **Anisong, J-Pop & OST** (kết nối gu cảm xúc/thẩm mỹ của Anime với nhạc sĩ, ca sĩ OP/ED).
4. **PlayMatch** — **Visual Novels & JRPGs** (tích hợp metadata từ VNDB: artstyle, seiyuu, studio).
5. **TabiMatch** — **Seichi Junrei** (gợi ý địa điểm thực tế tại Nhật Bản gắn với bối cảnh và không khí của tác phẩm).

*(Lưu ý phạm vi nghiên cứu khả thi: ưu tiên triển khai **3 domain cốt lõi trước** là **Anime + Manga/Light Novel + 1 domain đột phá [Music/OST hoặc Seichi Junrei]**).*

### 3.2. Các bài toán nghiên cứu sẽ triển khai
- **Visual-Semantic Bridging (Cross-Domain Cold-Start):** Dùng *Visual Embeddings* (`Eye-Candy`) và *Taste DNA Vector* (`Vibe Radar`) làm không gian ẩn chung để dự đoán sở thích ở domain mới khi người dùng chưa có lịch sử tương tác tại domain đó.
- **Heterogeneous Knowledge Graph:** Mở rộng đồ thị quan hệ hiện tại trong [`apps/api/src/anilist.ts`](apps/api/src/anilist.ts) (vốn mới có `PREQUEL`/`PARENT`) thành đồ thị dị thể nối các thực thể *Tác giả, Studio, Đạo diễn, Composer, Bối cảnh* qua các cạnh `ADAPTED_FROM`, `COMPOSED_BY`, `DIRECTED_BY`, `SET_IN`.
- **Explainable & Sequential Cross-Media Progression:** Giải thích lý do gợi ý xuyên miền và gợi ý đúng trình tự trải nghiệm (ví dụ: xem xong Anime → đọc tiếp Manga/LN tương ứng).
- **Thực nghiệm & Đánh giá (Benchmarking):** Mở rộng thư mục `benchmarks/` để đo **Recall@K**, **NDCG@K**, **Cold-start Improvement**, và **Diversity (ILD)** so sánh giữa Single-domain baseline và Cross-domain Musubi.

### 3.3. Hạng mục trình bày & truyền thông đã chuẩn bị
- Kịch bản thuyết trình tiếng Anh **5 phút cho 2 người** về đồ án **AniMatch** (theo cấu trúc *Start With Why* + *MIT "How to Speak"*).
- Kịch bản & **Storyboard chi tiết 2 phút** cho video giới thiệu tầm nhìn **Musubi** để trình chiếu ở cuối buổi thuyết trình cùng slide **Contributions**.
