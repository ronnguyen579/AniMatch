# AniMatch — Personalized Anime Recommendation System

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react)
![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

**Khám phá anime phù hợp với gu thẩm mỹ và cảm xúc của bạn, thay vì chỉ dựa vào bảng xếp hạng đại trà.**

AniMatch là hệ thống đề xuất anime cá nhân hóa xây dựng trên kiến trúc TypeScript full-stack (**React + Vite · Fastify · PostgreSQL**), kết hợp **Content-Based TF-IDF**, **SigLIP Dense Visual Embeddings**, **Multi-Channel Rocchio Preference Learning**, **MMR Diversity** và **Live AniList Franchise Continuity Gate**.

---

## Mục lục

- [1. Yêu cầu môi trường](#1-yêu-cầu-môi-trường)
- [2. Cài đặt từ đầu tới cuối (Đầy đủ Database)](#2-cài-đặt-từ-đầu-tới-cuối-đầy-đủ-database)
- [3. Kiểm tra & Chạy ứng dụng](#3-kiểm-tra--chạy-ứng-dụng)
- [4. Tính năng chính](#4-tính-năng-chính)
- [5. Kiến trúc hệ thống](#5-kiến-trúc-hệ-thống)
- [6. Kiểm thử & Benchmark](#6-kiểm-thử--benchmark)
- [7. Troubleshooting](#7-troubleshooting)

---

## 1. Yêu cầu môi trường

Cài đặt đầy đủ các công cụ sau trước khi bắt đầu:

| Phần mềm | Phiên bản yêu cầu | Ghi chú |
| --- | --- | --- |
| [Node.js](https://nodejs.org/en/download) | **22.x trở lên** (LTS) | Đi kèm `npm` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Bản mới nhất (Docker Compose v2) | Dùng để chạy PostgreSQL 17 |
| [Git](https://git-scm.com/downloads) | Bản mới nhất | Clone source code |

> Nếu không dùng Docker Desktop, bạn phải cài trực tiếp **PostgreSQL 17**, tạo database `animatch`, user `animatch` và điền đúng chuỗi kết nối vào `DATABASE_URL` trong file `.env`.

Kiểm tra nhanh trong terminal:

```bash
node -v
npm -v
docker -v
docker compose version
```

---

## 2. Cài đặt từ đầu tới cuối (Đầy đủ Database)

Tất cả các bước dưới đây đều **bắt buộc** để khởi tạo đầy đủ toàn bộ bảng, dữ liệu anime chính, visual metadata và danh mục NSFW trong PostgreSQL.

### Bước 1: Tải source code

```bash
git clone https://github.com/ronnguyen579/AniMatch.git
cd AniMatch
```

### Bước 2: Tạo file cấu hình `.env`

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

> Không commit file `.env` lên Git. Nếu không có `YOUTUBE_API_KEY`, hệ thống vẫn tự tìm và nhúng trailer mặc định.

### Bước 3: Cài đặt dependencies & khởi động PostgreSQL

```bash
npm ci
docker compose up -d
docker compose ps
```

Đợi đến khi container `postgres` báo trạng thái **`healthy`** (khoảng 5–10 giây ở lần chạy đầu tiên).

### Bước 4: Khởi tạo toàn bộ Schema & Migration Database

```bash
npm run db:init
```

Lệnh này thực thi `database/schema.sql`, tạo đầy đủ toàn bộ bảng (`anime`, `profiles`, `interactions`, `recommendation_events`, `watchlist`, `reentry_queue`, `anilist_relation_cache`, `external_watched`, `anime_media_cache` và các chỉ mục tìm kiếm/GIN).

### Bước 5: Nạp đầy đủ toàn bộ dữ liệu Anime vào PostgreSQL

Chạy lần lượt **cả 3 lệnh** sau để nạp toàn bộ kho anime chính (`data/anime_visual_enriched.csv` — 12.156 bộ kèm visual tags, palette, enriched themes) và kho dữ liệu 18+ (`data/hentai.csv`):

```bash
# 1. Import bộ dữ liệu anime chính (12.156 anime + quan hệ franchise)
npm run db:import

# 2. Tải metadata Hentai / Erotica về data/hentai.csv
npm run hentai:fetch

# 3. Nạp toàn bộ data/hentai.csv vào PostgreSQL
npm run hentai:import
```

> Nếu `npm run hentai:fetch` bị chậm hoặc bị giới hạn từ Jikan, chạy bằng nguồn AniList trực tiếp:
>
> ```bash
> npm run hentai:fetch -- --source=anilist --pages=20
> npm run hentai:import
> ```

### Bước 6: Kiểm tra dữ liệu đã nạp đủ vào Database

```bash
npm run data:audit
```

Hoặc kiểm tra nhanh trực tiếp qua PostgreSQL container:

```bash
docker compose exec postgres psql -U animatch -d animatch -c "SELECT COUNT(*) AS total_anime FROM anime;"
```

---

## 3. Kiểm tra & Chạy ứng dụng

Khởi động đồng thời Backend API và Frontend Web:

```bash
npm run dev
```

| Dịch vụ | Địa chỉ |
| --- | --- |
| **Giao diện Web (Frontend)** | http://127.0.0.1:5173 |
| **REST API (Backend)** | http://127.0.0.1:3001 |
| **Health Check** | http://127.0.0.1:3001/api/health |

Mở trình duyệt tại **`http://127.0.0.1:5173`** để bắt đầu sử dụng.

### Các lần chạy lại & tắt ứng dụng

- **Chạy lại:**

  ```bash
  docker compose up -d
  npm run dev
  ```

- **Tắt ứng dụng:** Nhấn `Ctrl + C` trong terminal chạy `npm run dev`, sau đó dừng container PostgreSQL:

  ```bash
  docker compose stop
  ```

> Dữ liệu được lưu bền vững trong Docker volume `animatch_pg`. **Không** chạy `docker compose down -v` nếu bạn muốn giữ nguyên database và lịch sử swipe.

---

## 4. Tính năng chính

- **3 Chế độ khám phá (Discovery Modes):**
  - **Eye-Candy First** (`15% Genre · 15% Theme · 70% Visual`): Học gu thẩm mỹ, ánh sáng, bảng màu và phong cách hình ảnh qua thao tác swipe và SigLIP dense embeddings.
  - **Content First** (`48% Genre · 42% Theme · 10% Visual`): Tập trung vào thể loại và chủ đề cốt truyện.
  - **Lapsed User** (`38% Genre · 37% Theme · 25% Visual`): Tối ưu cho người quay lại xem anime, có cân nhắc suy giảm lịch sử cũ.
- **Trải nghiệm Swipe & Phím tắt:**
  - Kéo **Phải / `ArrowRight`**: `Like`
  - Kéo **Trái / `ArrowLeft`**: `Pass`
  - Kéo **Lên / `ArrowUp`**: `Watched` (mở khóa các phần sequel tiếp theo)
  - Kéo **Xuống / `ArrowDown`**: Mở trang chi tiết đầy đủ (synopsis, studio, lịch phát sóng, trailer YouTube, cây franchise AniList, link xem chính thống)
  - Hỗ trợ **Undo**, **Auto-Pivot** (khi Pass/Watched 3 lần liên tiếp), và **Watchlist**.
- **Live Taste DNA (Vibe Radar):** Biểu đồ radar 3 tab (**Genre Radar**, **Theme Radar**, **Visual Radar**) cập nhật theo thời gian thực.
- **Strict Sequel Gate & Re-entry Queue:** Tự động khóa các phần sau cho tới khi bạn đánh dấu phần trước là `Watched`.
- **18+ NSFW Mode:** Tách biệt hoàn toàn dữ liệu SFW và 18+ trong Swipe, Discover, Search, Library và Radar.
- **Discover Catalog & Pick 1 Tonight:** Bộ lọc đa điều kiện (thể loại, theme, định dạng, thập kỷ, điểm số) và gợi ý 1 bộ nên xem tối nay kèm giải thích từng kênh điểm.

---

## 5. Kiến trúc hệ thống

```mermaid
flowchart LR
    U[Browser] --> W[React + Vite :5173]
    W -->|"/api proxy"| A[Fastify API :3001]
    A --> E[TypeScript Engine]
    A --> P[(PostgreSQL :5432)]
    A --> X[AniList / Jikan / YouTube]
    C[CSV & SigLIP Embeddings] --> I[db:import & hentai:import]
    I --> P
```

### Cấu trúc thư mục

```text
AniMatch/
├── apps/
│   ├── api/                 # Fastify REST API, franchise gate, media cache, embeddings loader
│   └── web/                 # React + Vite frontend, Swipe UI, Vibe Radar, Discover, Library
├── packages/
│   ├── engine/              # Recommendation engine (TF-IDF, Rocchio, SigLIP, Bayesian, MMR)
│   └── shared/              # Kiểu dữ liệu & helper dùng chung
├── database/
│   └── schema.sql           # PostgreSQL schema & migrations
├── data/
│   ├── anime.csv            # Dataset gốc
│   ├── anime_enriched.csv   # Dataset đã merge AniList
│   ├── anime_visual_enriched.csv  # Dataset đầy đủ nhất (mặc định khi db:import)
│   ├── visual_embeddings.f16.bin  # SigLIP float16 embeddings (768 chiều)
│   └── visual_embeddings_ids.json # Index ID của embeddings
├── scripts/
│   ├── init-db.ts           # Khởi tạo schema PostgreSQL
│   ├── import-anime.ts      # Import CSV + enrich themes + cache quan hệ AniList
│   ├── fetch-hentai.mjs     # Tải dữ liệu 18+ về data/hentai.csv
│   └── audit-data.mjs       # Kiểm tra độ phủ dữ liệu
├── benchmarks/
│   └── run.ts               # Benchmark mô phỏng
├── tests/                   # Unit & Playwright E2E tests
├── docker-compose.yml       # PostgreSQL 17 container
├── .env.example             # Mẫu biến môi trường
└── package.json             # npm workspaces & scripts
```

---

## 6. Kiểm thử & Benchmark

Kiểm tra typecheck, build production và chạy unit tests:

```bash
npm run typecheck
npm run build
npm test
```

Chạy kiểm thử giao diện E2E (Playwright):

```bash
npx playwright install
npm run test:e2e
```

Chạy benchmark mô phỏng:

```powershell
# Windows PowerShell
$env:SEEDS='10'; $env:STEPS='30'; npm run benchmark
```

```bash
# macOS / Linux
SEEDS=10 STEPS=30 npm run benchmark
```

---

## 7. Troubleshooting

| Lỗi thường gặp | Nguyên nhân & Cách xử lý |
| --- | --- |
| `npm is not recognized` | Chưa cài Node.js 22+ hoặc chưa mở lại terminal sau khi cài. |
| `running scripts is disabled` (PowerShell) | Chạy `npm.cmd` thay cho `npm`, hoặc chạy `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| `Cannot connect to Docker daemon` | Mở **Docker Desktop**, đợi khởi động xong rồi chạy lại `docker compose up -d`. |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL chưa chạy; kiểm tra bằng `docker compose ps`. |
| `SASL: client password must be a string` | Chưa tạo `.env` từ `.env.example` hoặc sai `DATABASE_URL`. |
| `relation anime does not exist` | Chưa chạy `npm run db:init`. |
| `Engine initialized: 0` | Chưa chạy `npm run db:import` hoặc chưa restart `npm run dev` sau khi import. |
| `EADDRINUSE` (cổng `3001` hoặc `5173`) | Đang có tiến trình cũ chiếm cổng; đóng terminal cũ hoặc tắt tiến trình đang nghe cổng đó. |
| `hentai:fetch` báo `fetch failed` | Kiểm tra mạng hoặc chạy `npm run hentai:fetch -- --source=anilist --pages=20`. |

---

**AniMatch** — Built with React, TypeScript, Fastify, and PostgreSQL.
