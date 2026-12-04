import dotenv from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { fetchDiverseJapaneseMusicCatalog, upsertOtoTracks } from '../apps/api/src/oto.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  try {
    const schemaPath = fileURLToPath(new URL('../database/schema.sql', import.meta.url));
    if (existsSync(schemaPath)) {
      await pool.query(readFileSync(schemaPath, 'utf8'));
    }

    console.log('1/2 Đang nạp kho nhạc Nhật Bản đa dạng từ iTunes JP (City Pop, Jazz Fusion, Shibuya-kei, Lo-Fi Jazz-Hop, Kankyo Ongaku, Shoegaze, Math Rock, Technopop, Wagakki, Modern J-Rock/R&B)…');
    const tracks = await fetchDiverseJapaneseMusicCatalog({ limitPerScene: 40, timeoutMs: 45000 });
    console.log(`    -> Thu thập được ${tracks.length} bài hát Nhật Bản thật có audio preview 30s.`);

    console.log('2/2 Đang lưu vào PostgreSQL bảng oto_tracks…');
    const saved = await upsertOtoTracks(pool, tracks);
    const stats = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE preview_url IS NOT NULL)::int AS with_preview,
        COUNT(DISTINCT era)::int AS eras,
        MIN(bpm)::int AS min_bpm,
        MAX(bpm)::int AS max_bpm
      FROM oto_tracks
    `);
    console.log(`    -> Đã lưu ${saved} bài. Thống kê oto_tracks:`, stats.rows[0]);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Import OtoMatch thất bại:', err);
  process.exit(1);
});
