# AniMatch — Personalized Anime Recommendation System

![Version](https://img.shields.io/badge/version-2.5-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react)
![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Status](https://img.shields.io/badge/status-development-orange)

**Khám phá anime phù hợp với gu của bạn, thay vì chỉ dựa vào bảng xếp hạng.**

AniMatch là hệ thống đề xuất anime cá nhân hóa, sử dụng phản hồi từ thao tác swipe để xây dựng hồ sơ sở thích theo thể loại, chủ đề và đặc trưng hình ảnh. Dự án được phát triển từ MVP Python/Streamlit thành ứng dụng full-stack TypeScript với React, Fastify và PostgreSQL.

> Đây là dự án học tập đang phát triển và kiểm thử, chưa được xác nhận production-ready.

## Mục lục

- [Cài đặt và chạy](#1-cài-đặt-và-chạy)
- [Tính năng](#2-tính-năng)
- [Recommendation engine](#3-recommendation-engine)
- [Kiến trúc và cấu trúc source](#4-kiến-trúc-và-cấu-trúc-source)
- [Dataset](#5-dataset)
- [Kiểm thử và benchmark](#6-kiểm-thử-và-benchmark)
- [Troubleshooting](#7-troubleshooting)
- [Giới hạn và roadmap](#8-giới-hạn-và-roadmap)

## 1. Cài đặt và chạy

### 1.1. Yêu cầu môi trường

| Phần mềm | Yêu cầu |
|---|---|
| [Node.js](https://nodejs.org/en/download) | 22 trở lên, ưu tiên LTS được hỗ trợ |
| npm | Đi kèm Node.js |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Đang chạy, có Docker Compose v2 |
| [Git](https://git-scm.com/downloads) | Không bắt buộc nếu tải ZIP |
| Internet | Cài dependencies, tải Docker image và sử dụng API bên ngoài |

Hỗ trợ Windows, macOS và Linux có môi trường tương thích. Không cần Python, Streamlit, CUDA hay GPU. Có thể dùng PostgreSQL 17 cài riêng thay Docker nếu tự cấu hình kết nối.

### 1.2. Tải source

Trên GitHub, chọn **Code → Download ZIP**, giải nén, sau đó mở terminal tại thư mục `AniMatch-main` chứa `package.json`, `docker-compose.yml` và `.env.example`.

Kiểm tra môi trường:

```bash
node -v
npm -v
docker -v
docker compose version
```

### 1.3. Tạo cấu hình môi trường

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS / Linux:

```bash
cp .env.example .env
```

Chỉ thực hiện khi chưa có `.env`. Cấu hình local mặc định:

```dotenv
DATABASE_URL=postgres://animatch:animatch_dev@127.0.0.1:5432/animatch
API_HOST=0.0.0.0
PORT=3001
WEB_ORIGIN=http://localhost:5173
YOUTUBE_API_KEY=
```

YouTube API key là tùy chọn; không cần để khởi động ứng dụng. Không đưa `.env` chứa thông tin thật lên GitHub. Mật khẩu mẫu chỉ dùng cho local development.

### 1.4. Cài dependencies và PostgreSQL

```bash
npm ci
docker compose up -d
docker compose ps
```

Đợi service `postgres` báo `healthy` trước khi tiếp tục. Lần đầu Docker có thể cần tải image PostgreSQL 17.

### 1.5. Khởi tạo database và import anime

```bash
npm run db:init
npm run db:import
```

Importer sử dụng `data/anime.csv`. Dataset đã có sẵn trong source; **không cần chạy script enrichment AniList để sử dụng ứng dụng**.

### 1.6. Khởi động ứng dụng

```bash
npm run dev
```

| Dịch vụ | Địa chỉ mặc định |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:3001 |
| API health | http://localhost:3001/api/health |

Giữ terminal đang chạy. Mở frontend trong trình duyệt. Nếu Vite chọn cổng khác, kiểm tra URL được in trong terminal và cấu hình origin tương ứng.

### 1.7. Những lần chạy tiếp theo

```bash
docker compose up -d
npm run dev
```

Không cần import lại nếu database và dataset không thay đổi. Khi schema hoặc dataset được cập nhật, chạy lại `db:init`, `db:import` theo yêu cầu bản nâng cấp rồi khởi động lại API.

Dừng ứng dụng bằng `Ctrl+C`, sau đó có thể dừng database:

```bash
docker compose stop
```

Dữ liệu PostgreSQL được lưu trong Docker volume `animatch_pg`. Không dùng `docker compose down -v` nếu muốn giữ dữ liệu.

## 2. Tính năng

### Ba chế độ khám phá

| Mode | Định hướng |
|---|---|
| Eye-Candy First | Ưu tiên đặc trưng hình ảnh, học gu từ swipe |
| Content First | Ưu tiên thể loại và chủ đề nội dung |
| Lapsed User | Khám phá lại anime dựa trên gu và lịch sử trước đó |

### Trải nghiệm người dùng

- Swipe Like / Pass / Watched, Undo và cập nhật hồ sơ sở thích.
- Vibe Radar thể hiện các tín hiệu gu nội dung và hình ảnh; bản 2.5 hướng đến tách Genre, Theme và Visual.
- Franchise prerequisite gate kết hợp dữ liệu catalogue và quan hệ AniList để hạn chế đề xuất sequel chưa đủ điều kiện.
- Bộ lọc số tập, ưu tiên chất lượng và trạng thái phát hành.
- Chi tiết anime, synopsis, studio, poster và trailer khi nguồn dữ liệu hỗ trợ.
- Watchlist, Library và Pick 1 Tonight; bản 2.5 hướng đến giải thích lựa chọn dựa trên tín hiệu sở thích.
- Auto-Pivot giúp mở rộng khám phá khi phản hồi cho thấy gu hiện tại không còn phù hợp.

Các tính năng phụ thuộc độ đầy đủ của metadata và cần tiếp tục kiểm thử tích hợp.

## 3. Recommendation engine

Engine TypeScript kết hợp content-based filtering, sparse TF-IDF, cập nhật hồ sơ theo Rocchio, quality scoring và Maximal Marginal Relevance (MMR) để cân bằng độ phù hợp và đa dạng. Bản 2.5 mở rộng tín hiệu Genre / Theme / Visual với trọng số theo mode, kết hợp cơ chế kiểm tra franchise.

Luồng xử lý khái quát:

```mermaid
flowchart TD
    A[Onboarding and swipe feedback] --> B[Taste profile]
    C[Anime catalogue] --> D[Candidate selection and filters]
    B --> E[Relevance and quality scoring]
    D --> E
    E --> F[Diversity and franchise checks]
    F --> G[Recommendation deck]
    G --> A
```

Đây là sơ đồ logic tổng quát, không phải thứ tự gọi hàm chính xác của mọi endpoint. Engine không phải bản port bit-for-bit của scikit-learn trong MVP Python; kết quả ranking có thể khác.

## 4. Kiến trúc và cấu trúc source

```mermaid
flowchart LR
    U[Browser] --> W[React + Vite]
    W --> A[Fastify REST API]
    A --> E[TypeScript Engine]
    A --> P[(PostgreSQL)]
    A --> X[AniList / Media APIs]
    C[CSV dataset] --> I[Import scripts]
    I --> P
```

Dự án dùng npm Workspaces trong một monorepo.

```text
AniMatch/
├── apps/
│   ├── api/                 # Fastify REST API
│   │   └── src/             # API, franchise, AniList, media, YouTube
│   └── web/                 # React + Vite
│       └── src/             # UI, swipe, radar, library
├── packages/
│   ├── engine/              # Recommendation engine
│   └── shared/              # Shared TypeScript contracts
├── database/
│   └── schema.sql           # PostgreSQL schema
├── data/
│   ├── anime.csv            # Dataset dùng khi import
│   └── readme.md
├── scripts/
│   ├── init-db.ts
│   └── import-anime.ts
├── benchmarks/
│   └── run.ts
├── tests/
├── anilist_enrich.mjs       # Enrichment tùy chọn
├── anilist_enriched.jsonl   # Cache enrichment (nếu có)
├── .env.example
├── docker-compose.yml
├── package.json
├── package-lock.json
├── tsconfig.base.json
├── QUICKSTART_VI.md
└── README.md
```

## 5. Dataset

Catalogue gốc có 12.156 anime. Metadata bao gồm tên, thể loại, chủ đề, synopsis, studio, rating, visual tags và các trường franchise tùy độ phủ dữ liệu.

AniList GraphQL hỗ trợ bổ sung metadata và quan hệ tác phẩm. Dataset hiện chưa có độ phủ đồng đều: visual tags không phải lúc nào cũng đại diện cho artstyle, và franchise chain có thể thiếu quan hệ. Không nên xem metadata thiếu là bằng chứng một anime không có nội dung cụ thể.

Enrichment là công việc riêng, không phải bước cài đặt. Nếu cần làm giàu dữ liệu, giữ bản sao CSV gốc và kiểm tra schema đầu ra trước khi thay file `data/anime.csv`. Tuân thủ điều khoản API và quyền phân phối dữ liệu, ảnh, trailer của từng nguồn.

## 6. Kiểm thử và benchmark

```bash
npm run typecheck
npm test
npm run build
```

Benchmark mặc định:

```bash
npm run benchmark
```

Windows PowerShell (10 seed, 30 lượt):

```powershell
$env:SEEDS='10'; $env:STEPS='30'; npm run benchmark
```

macOS / Linux:

```bash
SEEDS=10 STEPS=30 npm run benchmark
```

Kết quả dự kiến nằm tại `benchmarks/results/sequential.csv`. Benchmark gồm sáu kịch bản mô phỏng thuộc ba mode, ghi lại từng anime và phản hồi synthetic. Đây không phải nghiên cứu người dùng thật hay bằng chứng chất lượng production.

Nên kiểm thử thêm onboarding → swipe → refresh → undo → watchlist → library, franchise gate, mobile UI và độ trễ dưới tải đồng thời.

## 7. Troubleshooting

| Lỗi | Cách xử lý |
|---|---|
| `npm is not recognized` | Cài Node.js, mở lại terminal |
| `running scripts is disabled` | Dùng `npm.cmd` thay `npm` trong PowerShell |
| `docker is not recognized` | Cài Docker Desktop và mở lại terminal |
| `Cannot connect to Docker daemon` | Khởi động Docker Desktop |
| `SASL: client password must be a string` | Kiểm tra `.env` ở root và `DATABASE_URL` |
| `ECONNREFUSED 127.0.0.1:5432` | Kiểm tra PostgreSQL và cổng database |
| `relation anime does not exist` | Chạy `npm run db:init` |
| `Engine initialized: 0` | Import dataset rồi restart API |
| `Cannot find module` | Chạy `npm ci` tại root |
| `EADDRINUSE` | Cổng đã được sử dụng; đóng instance cũ hoặc đổi cấu hình đồng bộ |
| `Failed to fetch` | Kiểm tra API health, terminal backend, `WEB_ORIGIN` và `VITE_API_URL` nếu được cấu hình |
| `EAI_AGAIN` | Kiểm tra mạng hoặc DNS |

### Kiểm tra database

```bash
docker compose ps
docker compose logs postgres
```

Nếu dùng Node.js 22+, kiểm tra `.env` mà không in mật khẩu:

```bash
node --env-file=.env -e "const s=process.env.DATABASE_URL; console.log({loaded:!!s,hasPassword:s?!!new URL(s).password:false})"
```

Cả hai giá trị nên là `true` với cấu hình local mặc định. Nếu vẫn lỗi, gửi log terminal backend và lệnh đã chạy, che thông tin bí mật trước khi chia sẻ.

## 8. Giới hạn và roadmap

- Anonymous bearer session lưu token trong trình duyệt, không phải hệ thống tài khoản email/mật khẩu; chưa có account recovery.
- Engine dựng vector trong bộ nhớ Node.js; chưa xác nhận hiệu năng production dưới tải đồng thời.
- Franchise, visual metadata, trailer và giải thích đề xuất còn phụ thuộc chất lượng dữ liệu.
- Cần mở rộng unit tests, parity tests và end-to-end tests.
- Content Boundaries, multi-source enrichment, authentication đầy đủ và cloud deployment là hướng nâng cấp, không phải tính năng đã hoàn thiện.
- Trước khi public cần kiểm tra access control, rate limiting, CORS, backup, monitoring và quyền sử dụng dữ liệu.

### Lịch sử phát triển

| Phiên bản | Trọng tâm |
|---|---|
| 2.0 | Full-stack TypeScript rebuild |
| 2.1 | Swipe UX và Vibe Radar |
| 2.2 | AniList franchise, trailer, taste expansion |
| 2.3 | Mode-specific onboarding, Auto-Pivot, Library |
| 2.4 | Full Detail, recommendation quality, Pick 1 Tonight |
| 2.5 | Franchise gate, three-channel taste, Radar và Curator upgrade |

---

**AniMatch** — A personalized anime discovery project built with React, TypeScript, Fastify and PostgreSQL.
