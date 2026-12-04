# AniMatch & Project Musubi (結び)

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react)
![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_17-4169E1?logo=postgresql&logoColor=white)

> **One taste. Every medium. Connected by culture.**
> Hệ thống khám phá Anime cá nhân hóa (**AniMatch**) và cầu nối văn hóa Nhật Bản đa giác quan (**Project Musubi**) — kết nối từ những bộ anime bạn yêu thích sang **Manga/Light Novel (YomiMatch)**, **Âm nhạc Nhật Bản (OtoMatch)**, **Visual Novel (PlayMatch)** và **Hành hương địa danh thực tế (TabiMatch)**.

---

## Mục lục

- [1. Triết lý & Hệ thống thiết kế](#1-triết-lý--hệ-thống-thiết-kế)
- [2. Tính năng AniMatch (Core Anime Engine)](#2-tính-năng-animatch-core-anime-engine)
- [3. Project Musubi (結び) — 4 Thế giới Văn hóa Nhật Bản](#3-project-musubi-結び--4-thế-giới-văn-hóa-nhật-bản)
  - [3.1. YomiMatch — Đọc (Manga & Light Novel)](#31-yomimatch--đọc-manga--light-novel)
  - [3.2. OtoMatch — Nghe (Midnight Sonic Orbit)](#32-otomatch--nghe-midnight-sonic-orbit)
  - [3.3. PlayMatch — Chơi (Interactive VN Recommender & Dossier)](#33-playmatch--chơi-interactive-vn-recommender--dossier)
  - [3.4. TabiMatch — Đi (Văn hóa & Hành hương Seichi Junrei)](#34-tabimatch--đi-văn-hóa--hành-hương-seichi-junrei)
- [4. Yêu cầu môi trường](#4-yêu-cầu-môi-trường)
- [5. Cài đặt từ đầu tới cuối (Đầy đủ Database)](#5-cài-đặt-từ-đầu-tới-cuối-đầy-đủ-database)
- [6. Chạy ứng dụng](#6-chạy-ứng-dụng)
- [7. Kiến trúc hệ thống & Cấu trúc thư mục](#7-kiến-trúc-hệ-thống--cấu-trúc-thư-mục)
- [8. Kiểm thử & Benchmark](#8-kiểm-thử--benchmark)
- [9. Troubleshooting](#9-troubleshooting)

---

## 1. Triết lý & Hệ thống thiết kế

- **Inside-Out Taste DNA:** Thay vì ép người dùng vào bảng xếp hạng đại trà, AniMatch trích xuất **Taste DNA** (Thể loại, Chủ đề, Phong cách mỹ thuật, Ánh sáng, Bảng màu, Thập niên) và dùng chính DNA đó làm sợi chỉ đỏ (*Musubi*) dẫn sang các loại hình nghệ thuật khác của Nhật Bản.
- **Native Ritual cho từng loại hình:** Mỗi phân hệ trong Project Musubi sử dụng cơ chế tương tác tự nhiên nhất cho loại hình đó — *Blind Hook* để đọc, *Sonic Orbit Loop* để nghe, *Interactive Sliders & 16:9 Dossier* để khám phá game, và *360° Street View* để đặt chân tới địa danh.
- **Thẩm mỹ Midnight Atelier & Sumi / Shu-iro:** Nền sơn mài tối `#0a0a0c`, chữ ngà ấm *Cormorant Garamond / Shippori Mincho*, đường viền hairline `1px` và thanh tiến trình API `%` theo ngữ cảnh (**`Curating…`**, **`Calibrating…`**, **`Weaving…`**, **`Attuning…`**, **`Tracing…`**, **`Cataloging…`**) thay cho chữ *Loading* đơn điệu.

---

## 2. Tính năng AniMatch (Core Anime Engine)

- **3 Chế độ khám phá (Discovery Modes):**
  - **Eye-Candy First** (`15% Genre · 15% Theme · 70% Visual`): Học gu thẩm mỹ, ánh sáng, bảng màu và nét vẽ thông qua **SigLIP 768-dim Dense Visual Embeddings** và Visual Style tags.
  - **Content First** (`48% Genre · 42% Theme · 10% Visual`): Tập trung vào thể loại và chủ đề cốt truyện.
  - **Lapsed User** (`38% Genre · 37% Theme · 25% Visual`): Tối ưu cho người quay lại xem anime, có cân nhắc suy giảm lịch sử cũ.
- **0ms Optimistic Swipe & Phím tắt:**
  - `→` / Kéo phải: **Like** · `←` / Kéo trái: **Pass** · `↑` / Kéo lên: **Watched** · `↓` / Kéo xuống: **Xem chi tiết**.
  - Hỗ trợ **Undo**, **Auto-Pivot** (tự đổi hướng khi Pass/Watched 3 lần liên tiếp bằng thuật toán **MMR Diversity**), và **Watchlist**.
- **Live Taste DNA (Vibe Radar):** Biểu đồ radar 3 tab (**Genre Radar**, **Theme Radar**, **Visual Radar**) cập nhật tức thì theo từng lượt tương tác.
- **Strict Sequel Gate & AniList Franchise Graph:** Tự động khóa các phần hậu truyện (Sequel) cho tới khi bạn đánh dấu phần tiền truyện (Prequel) là `Watched`, kết hợp dữ liệu CSV nội bộ và **AniList GraphQL** cache trong PostgreSQL.
- **18+ NSFW Mode:** Cô lập hoàn toàn nội dung 18+ (Hentai / Erotica / Ecchi) khỏi Swipe, Discover, Search, Library và Radar khi đang tắt; mở khóa đầy đủ khi bật xác nhận 18+.
- **Discover Catalog & Pick 1 Tonight:** Lọc kho **12.156+ anime** theo thể loại, theme, demographic, định dạng, thập kỷ, điểm số; cùng **Pick 1 Tonight** chọn 1 bộ từ danh sách đã Like kèm phân tích từng kênh điểm.

---

## 3. Project Musubi (結び) — 4 Thế giới Văn hóa Nhật Bản

> **Cách mở khóa:** Bấm **5 lần** vào logo **`A`** ở góc trên bên trái thanh sidebar (hoặc kích hoạt Easter Egg) để kéo sợi chỉ đỏ *Shu-iro* mở cổng **Project Musubi**.

### 3.1. YomiMatch — Đọc (*Manga & Light Novel*)

- **Blind Hook Mode:** Cho phép làm mờ bìa sách và ẩn hoàn toàn tên tác phẩm — chỉ giữ lại **một câu hook cốt truyện** và cảm nhận thật từ người đọc để bạn chọn sách bằng trực giác thuần túy, không bị ảnh hưởng bởi hype.
- **2-Hop Cross-Domain Collaborative Filtering:** Kết hợp tín hiệu **Community Recommendations từ AniList** (từ các anime bạn đã Like/Watched) với **Local User-KNN** (những người dùng AniMatch có vector gu anime tương đồng).
- **Reader Reviews thật & Yomi Radar:** Hiển thị nhận xét từ AniList + bình luận cộng đồng (lưu PostgreSQL), lọc theo định dạng (*Manga / Light Novel*), cập nhật **Yomi Radar** và dẫn tới các nền tảng đọc bản quyền JP/EN (*MANGA Plus, Shonen Jump+, BOOK☆WALKER, Yen Press…*).

### 3.2. OtoMatch — Nghe (*Midnight Sonic Orbit*)

Thay thế hoàn toàn cơ chế swipe bằng **phòng nghe đĩa than tương tác** lấy cảm hứng từ bàn mixer DJ:

- **Vòng tròn Sonic Orbit 60fps:** Hiển thị tiến độ bài hát, **Radial FFT Audio Visualizer** theo tần số âm thanh thật, đường sóng năng lượng **PCM Waveform** khắc quanh vòng, và bìa album xoay ở tâm.
- **Mặc định Loop vô hạn (`∞ LOOP`):** Đoạn nhạc tự động crossfade mềm `1.5s` theo đường cong Equal-Power từ cuối vòng lặp về đầu vòng lặp, chạy liên tục không bị khựng cho tới khi bạn chọn chuyển bài.
- **Chuyển bài đúng Điểm Giao (Phrase-Quantized DJ Crossfader):**
  - Các **Cue Nodes (結び目)** được đặt tự động theo khuông nhạc (2-bar/4-bar BPM) và tinh chỉnh vào thung lũng năng lượng PCM thật.
  - **Chế độ mặc định (*Chờ đúng điểm giao*):** Khi bấm bài mới, bài hiện tại tiếp tục chạy tới đúng Cue Node gần nhất rồi mới hòa trộn **Equal-Power Crossfade + Bass-Swap (`BiquadFilterNode` high-pass sweep) + Micro Tempo Nudge ($\pm 6\%$)**.
  - **Smart Skip tới điểm giao:** Phân tích pha nhịp và độ tương đồng năng lượng PCM để nhảy micro-crossfade `220ms` cùng phách tới ngay 1 khuông nhạc trước điểm giao.
- **3 Vệ tinh chuyển hướng (Branching Satellites):** Tự động tính điểm hòa âm **Camelot Wheel (`1A–12B`)** và độ lệch BPM (hỗ trợ cả *half-time / double-time*) để gợi ý 3 ngã rẽ: **Giữ mạch (Same Orbit)**, **Đẩy nhịp (Lift Energy ↑)** và **Trầm lắng (Deep Drift ↓)**.
- **Kho nhạc Nhật thật quy mô lớn (`1.294+` bài):** Hợp nhất **66 tác phẩm tuyển chọn sâu** (kèm câu chuyện văn hóa, ý nghĩa tiếng Việt, lời bài hát từ **LRCLIB**) với kho **1.294+ bài nhạc Nhật thật** (City Pop, Jazz Fusion, Shibuya-kei, Lo-Fi Jazz-Hop, Kankyo Ongaku, Shoegaze, Math Rock, Technopop, Wagakki, J-Rock/R&B) lưu trong PostgreSQL `oto_tracks` qua Audio Stream Proxy (`/api/musubi/oto/stream`) và mở rộng trực tiếp từ **iTunes JP Search API**.
- **Session Tape Trail:** Ghi lại chuỗi bài đã nối mượt trong phiên nghe.

### 3.3. PlayMatch — Chơi (*Interactive VN Recommender & Dossier*)

Loại bỏ cơ chế quẹt thẻ dọc, nâng cấp thành hệ thống khám phá Visual Novel chuyên sâu lấy cảm hứng từ **Steam Interactive Recommender** & **itch.io Collections**:

- **Steam-Style Interactive Console (Re-rank `0ms`):**
  - 3 thanh trượt trực tiếp: **Popular ↔ Deep Niche**, **Classic ↔ Recent**, **Niche Shelves ↔ Anime DNA**.
  - Lọc theo thời lượng (*Ngắn <10h / Vừa 10–30h / Dài 30h+*), thể loại, **Có bản dịch tiếng Việt**, **OELVN / Non-JP**, và **Seed Anchoring** (ghim tối đa 3 VN mẫu *"Vì bạn thích…"*).
- **Widescreen 16:9 Hero Spotlight & Landscape Card Grid:** Tôn vinh CG artwork màn hình ngang tỷ lệ `16:9` (hover chuyển sang CG thứ 2), kèm thanh filmstrip và YouTube Trailer nhúng trực tiếp.
- **VN Dossier Modal (Trang chi tiết đầy đủ):** Click vào bất kỳ Visual Novel nào để xem:
  - **Gallery Screenshot 16:9** có nút `<` / `>` (Next/Prev) và phím `←` / `→`, phóng to Lightbox toàn màn hình.
  - **Nhà phát hành (Publishers)**, **Nhà phát triển (Developers)**, **Đội ngũ Staff** (Director, Scenario, Character Design, Art, Music), **Game Engine**, mức độ lồng tiếng, ngôn ngữ hỗ trợ, bản phát hành chính thức và **Relations** (Prequel/Sequel/Fandisc).
  - **Cấu hình tối thiểu & Cấu hình khuyến nghị:** Tổng hợp thật từ **Steam Store**, **SteamCMD** (dung lượng cài đặt GB, OS, Controller, Steam Deck) và **VNDB Releases**.
  - **Player Reviews thật (0% bịa):** Tích hợp trực tiếp nhận xét của người chơi từ **VNDB (`/reviews`)**, **Steam WebAPI**, và **Community Reviews** (chấm 4 trục *Story / Art & CG / OST / Pacing* + **Spoiler Guard** tự làm mờ).
- **itch.io-Style Real Niche Collections:** Tạo bộ sưu tập niche của riêng bạn hoặc **nhập trực tiếp danh sách công khai từ tài khoản VNDB (`u...`)** để chạy đồ thị gợi ý chéo (*Cross-Collection Co-occurrence*) tìm hidden gems.
- **Kho dữ liệu thật (`647+` Visual Novel):** Lưu trữ lâu dài trong PostgreSQL `visual_novels` (đồng bộ đa lát cắt từ **VNDB Kana API v2**: Mainstream, Cult, Deep Niche, OELVN, Vietnamese-translated).

### 3.4. TabiMatch — Đi (*Văn hóa & Hành hương Seichi Junrei*)

- **Cầu nối không gian thực tế:** Kết nối bầu không khí và mỹ thuật của anime bạn yêu thích (ví dụ *Kimi no Na wa.*, *Shinjuku Neon Noir*, *Shirakawa-go*, *Kamakura/Enoshima*) tới **15+ địa điểm văn hóa & hành hương Seichi Junrei** khắp Nhật Bản.
- **Side-by-Side 360° Street View & Map:** Đặt ảnh thực tế và khung **Google Street View 360° / Bản đồ nhúng trực tiếp** ngay cạnh nhau để bạn xoay nhìn khung cảnh ngoài đời thực khớp với phân cảnh anime.
- **Tabi Radar & Travel Notes:** Gợi ý mùa đẹp nhất trong năm, câu chuyện văn hóa bản địa và mẹo di chuyển thực tế.

---

## 4. Yêu cầu môi trường

| Phần mềm | Phiên bản yêu cầu | Ghi chú |
| --- | --- | --- |
| [Node.js](https://nodejs.org/en/download) | **22.x trở lên** (LTS) | Đi kèm `npm` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Bản mới nhất (Docker Compose v2) | Dùng để chạy PostgreSQL 17 |
| [Git](https://git-scm.com/downloads) | Bản mới nhất | Clone source code |

> Nếu không dùng Docker Desktop, bạn có thể cài trực tiếp **PostgreSQL 17**, tạo database `animatch`, user `animatch` và điền đúng chuỗi kết nối vào `DATABASE_URL` trong file `.env`.

---

## 5. Cài đặt từ đầu tới cuối (Đầy đủ Database)

### Bước 1: Tải source code & tạo `.env`

```bash
git clone https://github.com/ronnguyen579/AniMatch.git
cd AniMatch
```

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Nội dung `.env` mặc định:

```dotenv
DATABASE_URL=postgres://animatch:animatch_dev@127.0.0.1:5432/animatch
API_HOST=0.0.0.0
PORT=3001
WEB_ORIGIN=http://localhost:5173
YOUTUBE_API_KEY=
```

### Bước 2: Cài đặt dependencies & khởi động PostgreSQL

```bash
npm ci
docker compose up -d
docker compose ps
```

Đợi container `postgres` đạt trạng thái **`healthy`**.

### Bước 3: Khởi tạo Schema PostgreSQL

```bash
npm run db:init
```

### Bước 4: Nạp đầy đủ dữ liệu thật (Anime + 18+ + Visual Novel + Nhạc Nhật)

```bash
# 1. Nạp bộ dữ liệu Anime chính (12.156+ anime + visual metadata + quan hệ franchise)
npm run db:import

# 2. Tải & nạp dữ liệu 18+ (tùy chọn nhưng khuyến nghị cho đầy đủ NSFW Mode)
npm run hentai:fetch -- --source=anilist --pages=20
npm run hentai:import

# 3. Nạp kho Visual Novel thật từ VNDB (647+ VN đa tầng + link Steam/itch.io + review thật VNDB)
npm run vn:import

# 4. Nạp kho nhạc Nhật thật từ iTunes JP (1.294+ bài hát kèm BPM, Camelot Key & audio preview 30s)
npm run oto:import
```

### Bước 5: Kiểm tra độ phủ dữ liệu

```bash
npm run data:audit
```

---

## 6. Chạy ứng dụng

Khởi động đồng thời Backend API (`:3001`) và Frontend Web (`:5173`):

```bash
npm run dev
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| **Giao diện Web (Frontend)** | http://127.0.0.1:5173 |
| **REST API (Backend)** | http://127.0.0.1:3001 |
| **Health Check** | http://127.0.0.1:3001/api/health |

> **Dừng ứng dụng:** Nhấn `Ctrl + C` trong terminal chạy `npm run dev`, sau đó chạy `docker compose stop`. Dữ liệu và lịch sử tương tác được lưu bền vững trong volume `animatch_pg` (tránh chạy `docker compose down -v` nếu muốn giữ database).

---

## 7. Kiến trúc hệ thống & Cấu trúc thư mục

```mermaid
flowchart LR
    U[Browser] --> W[React + Vite :5173]
    W -->|"/api proxy + Audio Stream"| A[Fastify API :3001]
    A --> E[Engine: TF-IDF · SigLIP · Rocchio · MMR]
    A --> P[(PostgreSQL :5432)]
    A --> X[AniList · VNDB · SteamCMD · iTunes JP · LRCLIB · YouTube]
    I[CLI Importers: db:import · vn:import · oto:import] --> P
```

```text
AniMatch/
├── apps/
│   ├── api/                 # Fastify REST API, Musubi bridges (Yomi, Oto, Play, Tabi), Audio Proxy
│   └── web/                 # React 19 + Vite UI, Swipe, Sonic Orbit WebAudio, Play Dossier, Tabi 360°
├── packages/
│   ├── engine/              # Anime recommendation engine (TF-IDF, Rocchio, SigLIP, Bayesian, MMR)
│   └── shared/              # Shared types, PlayMatch interactive scorer, OtoMatch harmonic planner
├── database/
│   └── schema.sql           # PostgreSQL schema & migrations (anime, visual_novels, oto_tracks, musubi_*)
├── data/                    # CSV datasets & SigLIP float16 embeddings (768-dim)
├── scripts/
│   ├── init-db.ts           # Khởi tạo schema PostgreSQL
│   ├── import-anime.ts      # Import Anime + enrich themes + AniList relations
│   ├── import-vn.ts         # Import 647+ Visual Novel & review thật từ VNDB
│   ├── import-oto.ts        # Import 1.294+ bài nhạc Nhật thật từ iTunes JP
│   ├── fetch-hentai.mjs     # Tải metadata 18+
│   └── audit-data.mjs       # Kiểm tra độ phủ dữ liệu
├── benchmarks/              # Benchmark mô phỏng
├── tests/                   # Unit tests (node:test) & Playwright E2E tests
└── package.json             # npm workspaces & scripts
```

---

## 8. Kiểm thử & Benchmark

```bash
# Typecheck toàn bộ workspace (engine, api, web)
npm run typecheck

# Build production
npm run build

# Chạy toàn bộ 58 unit tests
npm test

# Chạy E2E tests (Playwright)
npx playwright install
npm run test:e2e
```

Chạy benchmark mô phỏng:

```powershell
# Windows PowerShell
$env:SEEDS='10'; $env:STEPS='30'; npm run benchmark
```

---

## 9. Troubleshooting

| Lỗi thường gặp | Nguyên nhân & Cách xử lý |
| --- | --- |
| `Cannot connect to Docker daemon` | Mở **Docker Desktop**, đợi khởi động xong rồi chạy `docker compose up -d`. |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL chưa chạy; kiểm tra bằng `docker compose ps`. |
| `SASL: client password must be a string` | Chưa tạo `.env` từ `.env.example` hoặc sai `DATABASE_URL`. |
| `Engine initialized: 0` | Chưa chạy `npm run db:import` hoặc chưa restart `npm run dev` sau khi import. |
| `PlayMatch` hoặc `OtoMatch` ít dữ liệu | Chạy `npm run vn:import` và `npm run oto:import` (hoặc bấm nút đồng bộ trực tiếp trên UI) rồi restart backend. |
| `OtoMatch` không phát tiếng khi vừa bấm | Trình duyệt chặn autoplay trước khi có thao tác người dùng; bấm vào nút Play ở tâm đĩa than để mở AudioContext. |
| `EADDRINUSE` (cổng `3001` hoặc `5173`) | Đang có tiến trình cũ chiếm cổng; đóng terminal cũ hoặc tắt tiến trình đang nghe cổng đó. |

---

**AniMatch & Project Musubi** — Built with React 19, TypeScript, Web Audio API, Fastify, and PostgreSQL.
