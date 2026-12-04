import dotenv from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  enrichVndbReleaseLinks,
  fetchDiverseVndbCatalog,
  fetchVndbPlayerReviews,
  upsertVisualNovels,
} from '../apps/api/src/play.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  try {
    const schemaPath = fileURLToPath(new URL('../database/schema.sql', import.meta.url));
    if (existsSync(schemaPath)) {
      await pool.query(readFileSync(schemaPath, 'utf8'));
    }

    console.log('1/3 Đang nạp thư viện Visual Novel đa dạng từ VNDB Kana API (Popular, Cult, Deep Niche, Modern, Classic, Short, OELVN, Vietnamese)…');
    const vns = await fetchDiverseVndbCatalog({ timeoutMs: 45000, deep: true });
    console.log(`    -> Nhận được ${vns.length} Visual Novel duy nhất từ VNDB.`);

    console.log('2/3 Đang bổ sung liên kết Steam / itch.io thật từ VNDB Releases…');
    const linkTargets = vns.slice(0, 260).map((v) => v.id);
    const links = await enrichVndbReleaseLinks(linkTargets, 25000);
    for (const vn of vns) {
      const hit = links.get(vn.id);
      if (hit) {
        if (hit.steamAppId && !vn.steamAppId) vn.steamAppId = hit.steamAppId;
        if (hit.storeUrl && !vn.storeUrl) vn.storeUrl = hit.storeUrl;
      }
    }
    const upserted = await upsertVisualNovels(pool, vns);
    console.log(`    -> Đã lưu ${upserted} Visual Novel thật vào bảng PostgreSQL visual_novels (${links.size} có link Steam/itch.io).`);

    console.log('3/3 Đang cache sẵn review thật từ người chơi VNDB cho 40 tác phẩm đa dạng (Popular + Cult + Niche)…');
    const topPopular = [...vns].sort((a, b) => b.voteCount - a.voteCount).slice(0, 18);
    const topCult = vns.filter((v) => v.voteCount >= 120 && v.voteCount < 1000).slice(0, 12);
    const topNiche = vns.filter((v) => v.voteCount >= 20 && v.voteCount < 120).slice(0, 10);
    const reviewTargets = [...new Map([...topPopular, ...topCult, ...topNiche].map((v) => [v.id, v])).values()];

    let totalReviewsSaved = 0;
    let vnsWithReviews = 0;
    for (const vn of reviewTargets) {
      try {
        const res = await fetchVndbPlayerReviews(vn.id);
        if (res.reviews.length > 0) {
          await pool.query(
            `INSERT INTO musubi_play_review_cache(vn_id, reviews, total_available, fetched_at)
             VALUES($1, $2::jsonb, $3, NOW())
             ON CONFLICT (vn_id) DO UPDATE SET reviews = EXCLUDED.reviews, total_available = EXCLUDED.total_available, fetched_at = NOW()`,
            [vn.id, JSON.stringify(res.reviews), res.totalAvailable]
          );
          totalReviewsSaved += res.reviews.length;
          vnsWithReviews++;
        }
      } catch {
        // Skip individual failures cleanly
      }
      await sleep(220);
    }
    console.log(`    -> Đã cache ${totalReviewsSaved} review thật từ người chơi VNDB cho ${vnsWithReviews} Visual Novel.`);

    const stats = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE vote_count >= 1200)::int AS mainstream,
        COUNT(*) FILTER (WHERE vote_count >= 260 AND vote_count < 1200)::int AS cult,
        COUNT(*) FILTER (WHERE vote_count < 260)::int AS niche,
        COUNT(*) FILTER (WHERE has_vietnamese = true)::int AS vietnamese,
        COUNT(*) FILTER (WHERE olang != 'ja')::int AS non_jp
      FROM visual_novels
    `);
    console.log('Hoàn tất import Visual Novels:', stats.rows[0]);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Import VN thất bại:', err);
  process.exit(1);
});
