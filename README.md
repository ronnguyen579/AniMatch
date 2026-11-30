# AniMatch 2.6 — Personalized Anime Recommendation System

![Version](https://img.shields.io/badge/version-2.6-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react)
![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Status](https://img.shields.io/badge/status-development-orange)

**Khám phá anime phù hợp với gu của bạn, thay vì chỉ dựa vào bảng xếp hạng.**

AniMatch là hệ thống đề xuất anime cá nhân hóa xây dựng trên TypeScript full-stack (**React + Vite · Fastify · PostgreSQL**), kết hợp **Content-Based TF-IDF**, **SigLIP Dense Visual Embeddings**, **Rocchio Preference Learning**, **MMR Diversity** và **Franchise Sequel Gate**.

> Đây là dự án học tập/nghiên cứu đang phát triển (tên thư mục phát triển nội bộ từ nhánh `2.5`, phát hành thực tế là **Update 2.6**).

---

## Mục lục

- [Điểm mới trong Update 2.6](#1-điểm-mới-trong-update-26)
- [Cài đặt từ A–Z](#2-cài-đặt-từ-a-z)
- [Nạp thêm dữ liệu Hentai / NSFW Mode (Tùy chọn)](#3-nạp-thêm-dữ-liệu-hentai--nsfw-mode-tùy-chọn)
- [Tính năng chính](#4-tính-năng-chính)
- [Kiến trúc & Recommendation Engine](#5-kiến-trúc--recommendation-engine)
- [Dataset & Scripts](#6-dataset--scripts)
- [Kiểm thử & Benchmark](#7-kiểm-thử--benchmark)
- [Troubleshooting](#8-troubleshooting)

---

## 1. Điểm mới trong Update 2.6

- **SigLIP Visual DNA & Toán học Engine chuẩn hóa**:
  - Tích hợp 12.156 vector hình ảnh SigLIP (`data/visual_embeddings.f16.bin`, 768 chiều) kèm **Mean-Centering** để khử lệch nón (anisotropy), giúp độ tương đồng hình ảnh trải đều trên `[-1, 1]`.
  - Chuẩn hóa `contentScore`, tổng trọng số `relevance` về đúng `1.0`, sửa lỗi Rocchio normalization khi `Pass` sớm, sửa làm tròn IEEE-754 `float16`, đồng bộ trọng số `/api/vibe`, và dùng **Leave-One-Out** + `bayesianQuality` cho *Pick 1 Tonight*.
- **Làm giàu & chuẩn hóa Themes (`import-anime.ts`)**:
  - Tự động trích xuất thêm tag `Theme-*` và `Setting-*` (lọc spoiler, `rank >= 55`, tối đa 8 tag AniList) từ `data/anime_visual_enriched.csv` và gộp từ đồng nghĩa (`CGDCT`, `Workplace`, `Love Polygon`, `Time Travel`, `Iyashikei`...), nâng độ phủ theme từ **6.490** lên **8.105 / 12.156 anime** (265 theme chuẩn hóa).
- **Strict Sequel Gate (Khóa/mở khóa theo từng phần)**:
  - Nạp sẵn đồ thị `PREQUEL` / `PARENT` từ dữ liệu AniList + title-prefix matching (`Season 2`, `II/III/IV`, `R2`, `After Story`, `Gintama°`...) ngay khi khởi động API.
  - Các phần sau bị khóa cứng **trước khi chạy MMR**; chỉ khi người dùng đánh dấu phần trước là **`Watched`** (`↑`) thì phần tiếp theo mới được mở khóa và nạp vào deck (kèm thông báo mở khóa trên UI). `Like`/`Pass` không mở khóa sequel.
- **NSFW Mode (18+)**:
  - Công tắc **18+ NSFW ON/OFF** trên Topbar và Preferences (có xác nhận tuổi).
  - Khi tắt: ẩn hoàn toàn `Hentai`, `Erotica`, `Ecchi` khỏi Swipe, Discover, Search, Library và Radar.
  - Khi bật: mở khóa dữ liệu 18+ với mức ưu tiên phân tầng (`Hentai/Erotica` > `Ecchi` > `SFW`) và ngưỡng sàn riêng (`5.5+`), kèm script `npm run hentai:fetch` (Jikan IPv4 + AniList GraphQL fallback) & `npm run hentai:import`.
- **Random hóa Cold-Start Deck theo Profile**:
  - Sử dụng `profile.id` làm `seed` cho nhiễu có kiểm soát ở những lượt đầu, giúp mỗi **New Profile** nhận được deck mở đầu khác nhau (không còn luôn đứng đầu bằng *Sousou no Frieren*) mà vẫn đúng gu và giữ ổn định khi tải lại trang.
- **Nâng cấp UI/UX Swipe & Startup**:
  - Card Swipe tự co giãn theo đúng tỷ lệ/độ phân giải thật của poster và tự nâng cấp ảnh MAL lên bản lớn (`424×600` / AniList `extraLarge`), không bị ép vuông hay mờ.
  - Căn **Vibe Radar** ngang hàng với cạnh trên cùng của card; sửa hình học SVG radar để nhãn không đè lên đỉnh đa giác.
  - Tự động retry `/api/options` khi Vite vừa khởi động trước Fastify (loại bỏ cảnh báo đỏ `500` giả lúc mới chạy `npm run dev`).

---

## 2. Cài đặt từ A–Z

### 2.1. Yêu cầu môi trường

| Phần mềm | Yêu cầu |
| --- | --- |
| [Node.js](https://nodejs.org/en/download) | **22 trở lên** (ưu tiên LTS) |
| npm | Đi kèm Node.js |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Đang chạy (hỗ trợ Docker Compose v2) |
| [Git](https://git-scm.com/downloads) | Để clone repo (hoặc tải file ZIP từ GitHub) |

> Không cần Python, CUDA hay GPU để chạy web (Python chỉ dùng nếu bạn muốn tự chạy lại script trích xuất SigLIP embeddings). Có thể dùng PostgreSQL 17 cài trực tiếp thay Docker nếu tự cấu hình `DATABASE_URL`.

### 2.2. Tải source code

```bash
git clone https://github.com/ronnguyen579/AniMatch.git
cd AniMatch
```

*(Nếu tải bằng ZIP từ GitHub: giải nén rồi mở terminal tại thư mục gốc chứa `package.json`, `docker-compose.yml` và `.env.example`.)*

Kiểm tra nhanh môi trường:

```bash
node -v
npm -v
docker -v
docker compose version
```

### 2.3. Tạo file cấu hình `.env`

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

> `YOUTUBE_API_KEY` là **tùy chọn** (nếu để trống, hệ thống vẫn dùng trailer mặc định từ Jikan/MyAnimeList). Không commit file `.env` lên GitHub.

### 2.4. Cài dependencies & khởi động PostgreSQL

```bash
npm ci
docker compose up -d
docker compose ps
```

Đợi container `postgres` chuyển sang trạng thái `healthy` (khoảng 5–10 giây ở lần chạy đầu).

### 2.5. Khởi tạo bảng & Import dữ liệu anime

```bash
npm run db:init
npm run db:import
```

- `db:init`: Tạo toàn bộ bảng và chạy migration cần thiết trong PostgreSQL.
- `db:import`: Tự động ưu tiên import từ `data/anime_visual_enriched.csv` (12.156 anime kèm enriched themes, visual tags, palette, poster HD và cache quan hệ AniList). Thời gian chạy khoảng 15–40 giây.

### 2.6. Chạy ứng dụng

```bash
npm run dev
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| **Giao diện Web (Frontend)** | http://127.0.0.1:5173 (hoặc http://localhost:5173) |
| **REST API (Backend)** | http://127.0.0.1:3001 |
| **Health Check** | http://127.0.0.1:3001/api/health |

Mở trình duyệt vào `http://127.0.0.1:5173` để bắt đầu sử dụng.

### 2.7. Các lần chạy tiếp theo & tắt ứng dụng

- **Chạy lại:**
  
  ```bash
  docker compose up -d
  npm run dev
  ```
  
- **Tắt ứng dụng:** Nhấn `Ctrl + C` ở terminal, sau đó dừng PostgreSQL (nếu muốn):
  
  ```bash
  docker compose stop
  ```
  
  > Dữ liệu được lưu bền vững trong Docker volume `animatch_pg`. **Không** dùng `docker compose down -v` nếu bạn muốn giữ lại database và lịch sử swipe.
  

---

## 3. Nạp thêm dữ liệu Hentai / NSFW Mode (Tùy chọn)

Dataset gốc (`12.156` anime) chỉ chứa rất ít phim 18+ (`7` Hentai, `27` Erotica, `335` Ecchi). Để nạp thêm kho phim Hentai/Erotica từ Jikan/MAL (tự động fallback sang AniList GraphQL nếu Jikan bị chặn/timeout):

```bash
# Bước 1: Tải metadata về data/hentai.csv (mặc định 15 trang/genre)
npm run hentai:fetch

# Bước 2: Nạp vào PostgreSQL
npm run hentai:import
```

Có thể tăng số trang tải để lấy nhiều bộ hơn:

```bash
npm run hentai:fetch -- --pages=50
```

Hoặc lấy trực tiếp từ AniList (50 bộ/trang):

```bash
npm run hentai:fetch -- --source=anilist --pages=20
```

Sau khi import xong, **restart `npm run dev`** và bật công tắc **`18+ NSFW`** ở góc trên bên phải (hoặc trong **Preferences**).

---

## 4. Tính năng chính

- **3 Discovery Modes**:
  - **Eye-Candy First** (`15% Genre · 15% Theme · 70% Visual`): Học gu thẩm mỹ/màu sắc/phong cách hình ảnh qua thao tác swipe và SigLIP Visual DNA.
  - **Content First** (`48% Genre · 42% Theme · 10% Visual`): Tập trung vào thể loại và chủ đề cốt truyện.
  - **Lapsed User** (`38% Genre · 37% Theme · 25% Visual`): Dành cho người quay lại xem anime, có cân nhắc suy giảm độ cũ của lịch sử.
- **Swipe Experience**:
  - Kéo **Phải / `ArrowRight`**: `Like`
  - Kéo **Trái / `ArrowLeft`**: `Pass`
  - Kéo **Lên / `ArrowUp`**: `Watched` (mở khóa các phần sequel tiếp theo)
  - Kéo **Xuống / `ArrowDown`**: Mở trang chi tiết đầy đủ (full synopsis, studio, lịch chiếu, trailer YouTube nhúng, cây franchise AniList).
  - Hỗ trợ **Undo**, **Auto-Pivot** (khi Pass/Watched 3 lần liên tiếp), và **Watchlist**.
- **Live Taste DNA (Vibe Radar)**: 3 tab trực quan **Genre Radar**, **Theme Radar**, **Visual Radar** cập nhật theo thời gian thực.
- **My Library & Pick 1 Tonight**: Quản lý danh sách Liked / Passed / Watched / Watchlist, đưa anime quay lại deck, và gợi ý *Pick 1 Tonight* theo ngày với giải thích chi tiết từng kênh điểm.

---

## 5. Kiến trúc & Recommendation Engine

```mermaid
flowchart LR
    U[Browser] --> W[React + Vite :5173]
    W -->|"/api proxy"| A[Fastify API :3001]
    A --> E[TypeScript Engine]
    A --> P[(PostgreSQL :5432)]
    A --> X[AniList / Jikan / YouTube APIs]
    C[CSV & SigLIP Embeddings] --> I[Import Scripts]
    I --> P
```

### Cấu trúc thư mục

```text
AniMatch/
├── apps/
│   ├── api/                 # Fastify REST API, franchise gate, media cache, embeddings loader
│   └── web/                 # React + Vite frontend, Swipe UI, Vibe Radar, Library
├── packages/
│   ├── engine/              # Recommendation engine (TF-IDF, Rocchio, SigLIP, Bayesian, MMR)
│   └── shared/              # Kiểu dữ liệu & helper dùng chung (NSFW, visual style taxonomy)
├── database/
│   └── schema.sql           # PostgreSQL schema & migrations
├── data/
│   ├── anime.csv            # Dataset gốc (12.156 anime)
│   ├── anime_enriched.csv   # Dataset đã merge AniList
│   ├── anime_visual_enriched.csv  # Dataset đầy đủ nhất (mặc định khi import)
│   ├── visual_embeddings.f16.bin  # SigLIP float16 embeddings (768-dim)
│   └── visual_embeddings_ids.json # Index ID của embeddings
├── scripts/
│   ├── init-db.ts           # Khởi tạo schema PostgreSQL
│   ├── import-anime.ts      # Import CSV + enrich themes + cache quan hệ AniList
│   ├── fetch-hentai.mjs     # Fetch Hentai/Erotica (Jikan IPv4 + AniList fallback)
│   └── extract-visual-metadata.py # Pipeline Python trích xuất màu sắc & SigLIP (tùy chọn)
├── benchmarks/
│   └── run.ts               # Benchmark 6 kịch bản synthetic
├── tests/                   # Unit & integration tests
├── anilist_enrich.mjs       # Tool batch enrich từ AniList GraphQL
├── docker-compose.yml       # PostgreSQL 17 container
├── .env.example             # Mẫu biến môi trường
└── package.json             # npm workspaces & scripts
```

---

## 6. Dataset & Scripts

| Lệnh | Công dụng |
| --- | --- |
| `npm run dev` | Chạy đồng thời API (`3001`) và Web (`5173`) |
| `npm run build` | Build production toàn bộ `@animatch/engine`, `@animatch/api`, `@animatch/web` |
| `npm run typecheck` | Kiểm tra TypeScript cho cả 3 workspace |
| `npm run db:init` | Khởi tạo / cập nhật bảng PostgreSQL |
| `npm run db:import` | Import `data/anime_visual_enriched.csv` (hoặc truyền đường dẫn CSV khác) |
| `npm run hentai:fetch` | Tải dữ liệu Hentai/Erotica về `data/hentai.csv` |
| `npm run hentai:import` | Nạp `data/hentai.csv` vào PostgreSQL |
| `npm run benchmark` | Chạy benchmark và xuất kết quả ra `benchmarks/results/` |

---

## 7. Kiểm thử & Benchmark

Kiểm tra typecheck, build và chạy toàn bộ bộ test (32 test cases):

```bash
npm run typecheck
npm run build
npx tsx --tsconfig tsconfig.base.json --test tests/*.test.ts
```

Chạy benchmark mô phỏng:

```powershell
# Windows PowerShell (10 seeds, 30 lượt)
$env:SEEDS='10'; $env:STEPS='30'; npm run benchmark
```

```bash
# macOS / Linux
SEEDS=10 STEPS=30 npm run benchmark
```

---

## 8. Troubleshooting

| Lỗi thường gặp | Nguyên nhân & Cách xử lý |
| --- | --- |
| `npm is not recognized` | Chưa cài Node.js 22+ hoặc chưa mở lại terminal sau khi cài. |
| `running scripts is disabled` (PowerShell) | Chạy `npm.cmd` thay `npm`, hoặc `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| `Cannot connect to Docker daemon` | Mở **Docker Desktop** và đợi khởi động xong rồi chạy lại `docker compose up -d`. |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL chưa chạy; kiểm tra bằng `docker compose ps`. |
| `SASL: client password must be a string` | Chưa tạo file `.env` từ `.env.example` hoặc sai `DATABASE_URL`. |
| `relation anime does not exist` | Chưa chạy `npm run db:init`. |
| `Engine initialized: 0` | Chưa chạy `npm run db:import` hoặc cần restart `npm run dev` sau khi import. |
| `EADDRINUSE` (cổng 3001 hoặc 5173) | Có tiến trình cũ đang chiếm cổng; đóng terminal cũ hoặc kill process đang nghe cổng đó. |
| `hentai:fetch` báo `fetch failed` | Kiểm tra mạng/VPN; script đã ép IPv4 và có fallback `-- --source=anilist`. |

### Lịch sử phiên bản

| Phiên bản | Trọng tâm |
| --- | --- |
| **2.0** | Full-stack TypeScript rebuild (React, Fastify, PostgreSQL) |
| **2.1** | Swipe UX & Vibe Radar |
| **2.2** | AniList franchise gate, YouTube trailer, taste expansion |
| **2.3** | Mode-specific onboarding, Auto-Pivot, Library |
| **2.4** | Full Detail sheet, recommendation quality, Pick 1 Tonight |
| **2.5** | Franchise ancestry, three-channel taste, Radar & Curator upgrade |
| **2.6** | SigLIP mean-centering & math fixes, enriched themes, NSFW Mode (18+), strict sequel unlock gate, seeded cold-start randomization, HD card sizing & startup auto-retry |

---

**AniMatch 2.6** — Built with React, TypeScript, Fastify and PostgreSQL.
