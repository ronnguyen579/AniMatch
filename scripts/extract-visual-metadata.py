#!/usr/bin/env python3
"""
AniMatch Visual Metadata & Embedding Extraction Pipeline.
Solves sparse visual metadata in data/anime.csv with 100% catalog coverage.

Modes:
  --mode color : CPU-only (Pillow + NumPy). Extracts palette, lighting & tone tags
                 + continuous color stats (~2-3 min for 12k images).
  --mode full  : GPU recommended (Google Colab Free T4 or local CUDA). Runs color stats
                 + SigLIP visual embeddings (data/visual_embeddings.f16.bin)
                 + Z-score calibrated Zero-Shot Visual Style Taxonomy.

Install dependencies:
  Color-only : pip install pillow numpy requests tqdm
  Full SigLIP: pip install pillow numpy requests tqdm torch transformers

Usage examples:
  python scripts/extract-visual-metadata.py --input data/anime_enriched.csv --mode full --min-score 6.5
  python scripts/extract-visual-metadata.py --input data/anime.csv --mode color
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import json
import math
import os
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import requests
from PIL import Image

try:
    from tqdm import tqdm
except ImportError:
    def tqdm(it, **kwargs):
        return it


STYLE_PROMPTS: List[Tuple[str, str]] = [
    ("style_retro_cel", "1980s 1990s retro cel-shaded hand-drawn vintage anime aesthetic"),
    ("style_modern_glossy", "sleek modern digital anime with crisp lines and glossy lighting"),
    ("style_painterly_watercolor", "painterly watercolor hand-painted soft background anime artstyle"),
    ("style_sketchy_ink", "rough sketchy ink lineart expressive traditional drawing anime style"),
    ("style_minimalist_flat", "minimalist flat colors clean vector graphic anime artstyle"),
    ("style_3d_cgi", "3D CGI computer generated rendered anime visual style"),
    ("style_chibi_cute", "cute chibi super-deformed lighthearted cartoon anime artstyle"),
    ("style_gritty_seinen", "gritty realistic detailed mature dark seinen anime artstyle"),
    ("style_surreal_avantgarde", "surreal abstract psychedelic avant-garde experimental anime art"),
    ("style_cinematic_atmospheric", "cinematic atmospheric lens flare dramatic sky anime cinematography"),
    ("style_cyberpunk_neon", "cyberpunk futuristic neon lights glowing sci-fi night anime aesthetic"),
    ("style_gothic_dark", "dark gothic moody shadows horror supernatural anime aesthetic"),
    ("style_pastel_dreamy", "soft pastel dreamy gentle romantic luminous anime artstyle"),
    ("style_dynamic_action", "high-energy dynamic motion lines explosive shonen battle anime art"),
    ("style_warm_nostalgic", "warm golden sunset slice of life nostalgic peaceful anime scenery"),
    ("style_mecha_scifi", "detailed mechanical mecha spaceships industrial sci-fi anime visual"),
    ("style_monochrome_noir", "high contrast monochrome black and white noir anime visual style"),
    ("style_moe_vibrant", "bright colorful vibrant cute expressive moe anime character art"),
]


def crop_poster_center(img: Image.Image) -> Image.Image:
    """Strip top/bottom 14% margins of posters where title logos & credits live."""
    w, h = img.size
    if h > w * 1.1:
        top = int(h * 0.12)
        bottom = int(h * 0.86)
        if bottom > top + 32:
            return img.crop((0, top, w, bottom))
    return img


def compute_color_features(img: Image.Image) -> Tuple[List[str], Dict[str, float]]:
    """Extract deterministic palette, lighting & color-temperature tags in HSV space."""
    small = crop_poster_center(img).convert("RGB").resize((128, 128), Image.Resampling.BILINEAR)
    arr = np.asarray(small, dtype=np.float32) / 255.0
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    delta = cmax - cmin

    sat = np.where(cmax > 1e-5, delta / np.maximum(cmax, 1e-5), 0.0)
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b

    mean_sat = float(np.mean(sat))
    p90_sat = float(np.percentile(sat, 90))
    mean_lum = float(np.mean(lum))
    contrast = float(np.std(lum))

    # Hue in degrees [0, 360) for chromatic pixels
    chroma_mask = (sat > 0.20) & (lum > 0.12) & (lum < 0.92)
    warm_ratio = 0.5
    if np.any(chroma_mask):
        hue = np.zeros_like(cmax)
        mask_r = (cmax == r) & (delta > 1e-5)
        mask_g = (cmax == g) & (delta > 1e-5)
        mask_b = (cmax == b) & (delta > 1e-5)
        hue[mask_r] = (60.0 * (((g[mask_r] - b[mask_r]) / delta[mask_r]) % 6))
        hue[mask_g] = (60.0 * (((b[mask_g] - r[mask_g]) / delta[mask_g]) + 2))
        hue[mask_b] = (60.0 * (((r[mask_b] - g[mask_b]) / delta[mask_b]) + 4))
        ch = hue[chroma_mask]
        warm = ((ch < 65) | (ch >= 325)).mean()
        cool = ((ch >= 165) & (ch < 275)).mean()
        warm_ratio = float(warm / max(1e-5, warm + cool))

    tags: List[str] = []
    # Palette saturation
    if mean_sat < 0.14 and p90_sat < 0.30:
        tags.append("palette_monochrome")
    elif mean_sat >= 0.44:
        tags.append("palette_vibrant")
    elif mean_sat >= 0.22 and mean_lum >= 0.56:
        tags.append("palette_pastel")
    elif mean_sat < 0.28:
        tags.append("palette_muted")

    # Lighting / contrast
    if mean_lum < 0.34:
        tags.append("lighting_dark_noir")
    elif mean_lum > 0.62:
        tags.append("lighting_bright_airy")
    if contrast > 0.27:
        tags.append("lighting_high_contrast")

    # Color temperature / neon
    if p90_sat > 0.78 and mean_lum < 0.45 and contrast > 0.24:
        tags.append("tone_neon")
    elif mean_sat >= 0.16:
        if warm_ratio >= 0.62:
            tags.append("tone_warm")
        elif warm_ratio <= 0.38:
            tags.append("tone_cool")

    stats = {
        "brightness": round(mean_lum, 3),
        "saturation": round(mean_sat, 3),
        "contrast": round(contrast, 3),
        "warmth": round(warm_ratio, 3),
    }
    return tags, stats


def download_image(url: str, dest: Path, timeout: int = 12) -> Optional[Path]:
    if not url or not url.startswith("http"):
        return None
    if dest.exists() and dest.stat().st_size > 512:
        return dest
    try:
        resp = requests.get(url, timeout=timeout, headers={"User-Agent": "AniMatchVisualPipeline/1.0"})
        if resp.status_code == 200 and len(resp.content) > 512:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(resp.content)
            return dest
    except Exception:
        return None
    return None


def main() -> None:
    ap = argparse.ArgumentParser(description="Extract visual metadata and embeddings for AniMatch.")
    ap.add_argument("--input", default="data/anime.csv", help="Input CSV path (anime.csv or anime_enriched.csv)")
    ap.add_argument("--output", default="data/anime_visual_enriched.csv", help="Output enriched CSV path")
    ap.add_argument("--cache-dir", default=".cache/visual_images", help="Local image cache directory")
    ap.add_argument("--emb-bin", default="data/visual_embeddings.f16.bin", help="Output float16 embeddings binary")
    ap.add_argument("--emb-meta", default="data/visual_embeddings_ids.json", help="Output embeddings index JSON")
    ap.add_argument("--mode", choices=["color", "full"], default="full", help="color (CPU-only) or full (SigLIP)")
    ap.add_argument("--model", default="google/siglip-base-patch16-224", help="HuggingFace SigLIP/CLIP model id (224 is ~3x faster than 384)")
    ap.add_argument("--min-score", type=float, default=None, help="Optional score filter (e.g. 6.5) for faster test runs")
    ap.add_argument("--batch-size", type=int, default=96, help="Vision model inference batch size (use 64-128 on RTX 3060)")
    ap.add_argument("--no-fp16", action="store_true", help="Disable float16 autocast on CUDA")
    ap.add_argument("--workers", type=int, default=16, help="Concurrent image download/decode workers")
    ap.add_argument("--z-threshold", type=float, default=1.15, help="Z-score threshold for assigning style tags")
    ap.add_argument("--max-styles", type=int, default=3, help="Max zero-shot style tags per anime")
    ap.add_argument("--merge-emb", action="store_true", help="Merge new embeddings into existing --emb-bin/--emb-meta instead of overwriting")
    args = ap.parse_args()

    in_path = Path(args.input)
    if not in_path.exists():
        print(f"Input CSV not found: {in_path}", file=sys.stderr)
        sys.exit(1)

    with in_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = list(reader.fieldnames or [])
        rows = list(reader)

    print(f"Loaded {len(rows)} rows from {in_path}")

    # Select target rows
    targets: List[Tuple[int, dict]] = []
    for idx, row in enumerate(rows):
        if args.min_score is not None:
            try:
                sc = float(row.get("score") or "")
            except ValueError:
                continue
            if not math.isfinite(sc) or sc < args.min_score:
                continue
        targets.append((idx, row))
    print(f"Processing {len(targets)} anime in mode='{args.mode}'")

    cache_dir = Path(args.cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)

    # Step 1: Download poster + optional banner concurrently (resumable cache)
    def fetch_pair(item: Tuple[int, dict]) -> Tuple[int, int, Optional[Path], Optional[Path]]:
        idx, r = item
        mal_id = int(float(r["mal_id"]))
        poster_url = (r.get("anilist_poster_url") or r.get("image_url") or "").strip()
        banner_url = (r.get("banner_url") or r.get("anilist_banner_url") or "").strip()
        p_path = download_image(poster_url, cache_dir / f"{mal_id}_poster.jpg") if poster_url else None
        b_path = download_image(banner_url, cache_dir / f"{mal_id}_banner.jpg") if banner_url else None
        return idx, mal_id, p_path, b_path

    downloaded: List[Tuple[int, int, Optional[Path], Optional[Path]]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        for res in tqdm(pool.map(fetch_pair, targets), total=len(targets), desc="Downloading images"):
            downloaded.append(res)

    # Step 2: Color & lighting features (CPU, 100% deterministic)
    palette_by_idx: Dict[int, List[str]] = {}
    stats_by_idx: Dict[int, Dict[str, float]] = {}
    valid_items: List[Tuple[int, int, Optional[Path], Optional[Path]]] = []

    for idx, mal_id, p_path, b_path in tqdm(downloaded, desc="Extracting color/lighting"):
        primary = b_path or p_path
        if not primary:
            continue
        try:
            with Image.open(primary) as im:
                im.load()
                tags, stats = compute_color_features(im)
                palette_by_idx[idx] = tags
                stats_by_idx[idx] = stats
                valid_items.append((idx, mal_id, p_path, b_path))
        except Exception:
            continue

    print(f"Color/lighting extracted for {len(valid_items)}/{len(targets)} anime")

    # Step 3: Dense SigLIP Embeddings + Zero-Shot Style Taxonomy (full mode)
    style_tags_by_idx: Dict[int, List[str]] = {}
    if args.mode == "full" and valid_items:
        try:
            import torch
            from transformers import AutoModel, AutoProcessor
        except ImportError as exc:
            print(
                f"\n[WARN] Không thể chạy mode 'full' vì thiếu thư viện: {exc}\n"
                "Hãy cài: pip install torch transformers sentencepiece protobuf\n"
                "Đang lưu kết quả color/lighting đã trích xuất xong (ảnh đã cache nên chạy lại sẽ rất nhanh).",
                file=sys.stderr,
            )
            args.mode = "color"

    if args.mode == "full" and valid_items:
        def unwrap_feats(out):
            if hasattr(out, "pooler_output") and out.pooler_output is not None:
                return out.pooler_output
            if hasattr(out, "last_hidden_state"):
                return out.last_hidden_state[:, 0]
            return out

        device = "cuda" if torch.cuda.is_available() else "cpu"
        use_fp16 = device == "cuda" and not args.no_fp16
        if device == "cpu":
            print(
                "[WARN] PyTorch đang chạy trên CPU (torch.cuda.is_available() == False) nên sẽ rất chậm!\n"
                "Nếu bạn dùng GPU NVIDIA (RTX 3060), hãy cài bản PyTorch hỗ trợ CUDA:\n"
                "  pip install --upgrade --force-reinstall torch --index-url https://download.pytorch.org/whl/cu124",
                file=sys.stderr,
            )
        else:
            torch.backends.cuda.matmul.allow_tf32 = True
        print(f"Loading vision model {args.model} on {device} (fp16={use_fp16}, batch={args.batch_size})...")
        processor = AutoProcessor.from_pretrained(args.model)
        model = AutoModel.from_pretrained(args.model).to(device)
        if use_fp16:
            model = model.half()
        model.eval()

        # Precompute normalized text embeddings for style taxonomy
        prompt_names = [p[0] for p in STYLE_PROMPTS]
        prompt_texts = [p[1] for p in STYLE_PROMPTS]
        with torch.inference_mode():
            text_inputs = processor(text=prompt_texts, padding="max_length", truncation=True, return_tensors="pt").to(device)
            text_feats = unwrap_feats(model.get_text_features(**text_inputs)).float()
            text_feats = text_feats / text_feats.norm(dim=-1, keepdim=True)
            text_feats_np = text_feats.cpu().numpy().astype(np.float32)

        all_ids: List[int] = []
        all_idx: List[int] = []
        all_embs: List[np.ndarray] = []

        def load_item_images(item: Tuple[int, int, Optional[Path], Optional[Path]]) -> Tuple[int, int, List[Image.Image]]:
            r_idx, mal_id, p_path, b_path = item
            loaded: List[Image.Image] = []
            if b_path:
                try:
                    with Image.open(b_path) as im:
                        loaded.append(im.convert("RGB").copy())
                except Exception:
                    pass
            if p_path:
                try:
                    with Image.open(p_path) as im:
                        loaded.append(crop_poster_center(im.convert("RGB")).copy())
                except Exception:
                    pass
            return r_idx, mal_id, loaded

        # Batch inference (mean-pool banner + center-cropped poster when both exist)
        batch_imgs: List[Image.Image] = []
        batch_meta: List[Tuple[int, int, int]] = []  # (idx, mal_id, count_images)

        def flush_batch() -> None:
            if not batch_imgs:
                return
            with torch.inference_mode():
                inputs = processor(images=batch_imgs, return_tensors="pt")
                pixel_values = inputs["pixel_values"].to(device, non_blocking=True)
                if use_fp16:
                    pixel_values = pixel_values.half()
                feats = unwrap_feats(model.get_image_features(pixel_values=pixel_values)).float()
                feats = feats / feats.norm(dim=-1, keepdim=True)
                feats_np = feats.cpu().numpy().astype(np.float32)
            cursor = 0
            for r_idx, mal_id, count in batch_meta:
                sub = feats_np[cursor:cursor + count]
                cursor += count
                pooled = sub.mean(axis=0)
                norm = np.linalg.norm(pooled)
                if norm > 0:
                    pooled = pooled / norm
                all_idx.append(r_idx)
                all_ids.append(mal_id)
                all_embs.append(pooled)
            batch_imgs.clear()
            batch_meta.clear()

        decode_workers = min(8, max(2, args.workers // 2))
        with concurrent.futures.ThreadPoolExecutor(max_workers=decode_workers) as decode_pool:
            for r_idx, mal_id, loaded in tqdm(decode_pool.map(load_item_images, valid_items, chunksize=8), total=len(valid_items), desc="Encoding SigLIP embeddings"):
                if not loaded:
                    continue
                batch_imgs.extend(loaded)
                batch_meta.append((r_idx, mal_id, len(loaded)))
                if len(batch_imgs) >= args.batch_size:
                    flush_batch()
            flush_batch()

        if all_embs:
            emb_matrix = np.stack(all_embs, axis=0).astype(np.float32)  # (N, D)
            emb_bin_path = Path(args.emb_bin)
            emb_meta_path = Path(args.emb_meta)
            emb_bin_path.parent.mkdir(parents=True, exist_ok=True)

            # Optional merge with existing float16 embeddings so running on a second CSV
            # (e.g. data/hentai.csv) appends new IDs without wiping the main catalog embeddings,
            # and calibrates Z-scores against the full combined catalog distribution.
            cal_matrix = emb_matrix
            save_ids = list(all_ids)
            save_matrix = emb_matrix
            if args.merge_emb and emb_bin_path.exists() and emb_meta_path.exists():
                try:
                    prev_meta = json.loads(emb_meta_path.read_text(encoding="utf-8"))
                    prev_ids = prev_meta.get("ids", [])
                    prev_dim = int(prev_meta.get("dim", 0))
                    prev_dtype = "<f4" if prev_meta.get("dtype") == "float32" else "<f2"
                    if prev_dim == int(emb_matrix.shape[1]) and prev_ids:
                        raw = np.fromfile(emb_bin_path, dtype=prev_dtype)
                        if raw.size >= len(prev_ids) * prev_dim:
                            prev_mat = raw[: len(prev_ids) * prev_dim].reshape(len(prev_ids), prev_dim).astype(np.float32)
                            id_to_pos = {int(mid): pos for pos, mid in enumerate(prev_ids)}
                            merged_ids = [int(mid) for mid in prev_ids]
                            merged_rows = [prev_mat[pos] for pos in range(len(prev_ids))]
                            added_count = 0
                            updated_count = 0
                            for new_pos, mid in enumerate(all_ids):
                                if mid in id_to_pos:
                                    merged_rows[id_to_pos[mid]] = emb_matrix[new_pos]
                                    updated_count += 1
                                else:
                                    id_to_pos[mid] = len(merged_ids)
                                    merged_ids.append(mid)
                                    merged_rows.append(emb_matrix[new_pos])
                                    added_count += 1
                            save_ids = merged_ids
                            save_matrix = np.stack(merged_rows, axis=0).astype(np.float32)
                            cal_matrix = save_matrix
                            print(f"Merged embeddings: {len(prev_ids)} existing + {added_count} new ({updated_count} updated) = {len(save_ids)} total")
                except Exception as exc:
                    print(f"[WARN] Could not merge existing embeddings ({exc}); saving new batch only.", file=sys.stderr)

            # Save float16 embeddings for AniMatch API
            save_matrix.astype("<f2").tofile(emb_bin_path)
            emb_meta_path.write_text(
                json.dumps({"ids": save_ids, "dim": int(save_matrix.shape[1]), "dtype": "float16", "model": args.model}),
                encoding="utf-8",
            )
            print(f"Saved {len(save_ids)} embeddings (dim={save_matrix.shape[1]}) -> {emb_bin_path}")

            # Z-score calibrated zero-shot style assignment across the catalog distribution
            cal_sims = cal_matrix @ text_feats_np.T
            mean = cal_sims.mean(axis=0, keepdims=True)
            std = np.maximum(cal_sims.std(axis=0, keepdims=True), 1e-6)
            sims = emb_matrix @ text_feats_np.T  # (N, num_styles)
            zscores = (sims - mean) / std
            for row_pos, r_idx in enumerate(all_idx):
                z = zscores[row_pos]
                order = np.argsort(-z)
                picked = [prompt_names[j] for j in order if z[j] >= args.z_threshold][: args.max_styles]
                if not picked:
                    # Fallback to top-1 if clearly positive above catalog median
                    top_j = int(order[0])
                    if z[top_j] >= 0.75:
                        picked = [prompt_names[top_j]]
                style_tags_by_idx[r_idx] = picked

    # Step 4: Merge back into CSV
    extra_cols = ["visual_style_tags", "visual_palette_tags", "visual_era", "visual_color_stats"]
    out_fields = list(dict.fromkeys(fieldnames + extra_cols))
    for idx, row in enumerate(rows):
        aired = (row.get("aired_from") or "").strip()
        year_val = (row.get("year") or "").strip()
        if not year_val and len(aired) >= 4 and aired[:4].isdigit():
            row["year"] = aired[:4]
        y = int(float(row["year"])) if row.get("year") and row["year"].replace(".", "", 1).isdigit() else 0
        row["visual_era"] = f"era_{(y // 10) * 10}s" if 1970 <= y <= 2029 else row.get("visual_era", "")

        existing_styles = [x.strip() for x in (row.get("visual_style_tags") or "").split("|") if x.strip()]
        merged_styles = list(dict.fromkeys(existing_styles + style_tags_by_idx.get(idx, [])))
        row["visual_style_tags"] = "|".join(merged_styles)

        existing_palette = [x.strip() for x in (row.get("visual_palette_tags") or "").split("|") if x.strip()]
        merged_palette = list(dict.fromkeys(existing_palette + palette_by_idx.get(idx, [])))
        row["visual_palette_tags"] = "|".join(merged_palette)

        if idx in stats_by_idx:
            row["visual_color_stats"] = json.dumps(stats_by_idx[idx], separators=(",", ":"))
        else:
            row.setdefault("visual_color_stats", "")

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=out_fields)
        writer.writeheader()
        writer.writerows(rows)

    n_style = sum(1 for r in rows if r.get("visual_style_tags"))
    n_pal = sum(1 for r in rows if r.get("visual_palette_tags"))
    print(f"Wrote {out_path}: {len(rows)} rows | visual_style_tags: {n_style} | visual_palette_tags: {n_pal}")


if __name__ == "__main__":
    main()
