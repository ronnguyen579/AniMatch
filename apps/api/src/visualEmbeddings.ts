import { existsSync, readFileSync } from 'node:fs';

/** Decode an IEEE-754 binary16 value into a standard JS number. */
export function float16ToNumber(h: number): number {
 const s = (h & 0x8000) >> 15;
 const e = (h & 0x7c00) >> 10;
 const f = h & 0x03ff;
 if (e === 0) return (s ? -1 : 1) * 2 ** -14 * (f / 1024);
 if (e === 31) return f ? NaN : (s ? -Infinity : Infinity);
 return (s ? -1 : 1) * 2 ** (e - 15) * (1 + f / 1024);
}

/** Encode a number into IEEE-754 binary16 (round-to-nearest with carry handling). */
export function numberToFloat16(val: number): number {
 const view = new DataView(new ArrayBuffer(4));
 view.setFloat32(0, val, true);
 const x = view.getUint32(0, true);
 const sign = (x >> 16) & 0x8000;
 const rawExp = (x >> 23) & 0xff;
 let frac = x & 0x007fffff;
 if (rawExp === 0xff) return frac ? 0x7e00 : (sign | 0x7c00);
 const exp = rawExp - 127 + 15;
 if (exp <= 0) {
  if (exp < -10) return sign;
  const sub = (frac | 0x00800000) >> (1 - exp);
  return sign + ((sub + 0x00001000) >> 13);
 }
 if (exp >= 31) return sign | 0x7c00;
 const rounded = (exp << 10) + ((frac + 0x00001000) >> 13);
 return sign | (rounded >= 0x7c00 ? 0x7c00 : rounded);
}

export interface VisualEmbeddingMeta {
 ids: number[];
 dim: number;
 dtype?: 'float16' | 'float32';
 model?: string;
}

/** Load precomputed visual embeddings produced by scripts/extract-visual-metadata.py.
 * Returns an empty map cleanly when files are not present yet. */
export function loadVisualEmbeddingsFromDisk(binPath: string, metaPath: string): { embeddings: Map<number, Float32Array>; model: string | null } {
 const embeddings = new Map<number, Float32Array>();
 if (!existsSync(binPath) || !existsSync(metaPath)) return { embeddings, model: null };
 const meta = JSON.parse(readFileSync(metaPath, 'utf8')) as VisualEmbeddingMeta;
 if (!Array.isArray(meta.ids) || !Number.isInteger(meta.dim) || meta.dim <= 0) return { embeddings, model: null };
 const buf = readFileSync(binPath);
 const dtype = meta.dtype ?? 'float16';
 const bytesPerVal = dtype === 'float32' ? 4 : 2;
 const expected = meta.ids.length * meta.dim * bytesPerVal;
 if (buf.byteLength < expected) return { embeddings, model: null };
 const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
 for (let i = 0; i < meta.ids.length; i++) {
  const id = meta.ids[i];
  const vec = new Float32Array(meta.dim);
  const baseOffset = i * meta.dim * bytesPerVal;
  for (let d = 0; d < meta.dim; d++) {
   const off = baseOffset + d * bytesPerVal;
   vec[d] = dtype === 'float32' ? view.getFloat32(off, true) : float16ToNumber(view.getUint16(off, true));
  }
  embeddings.set(id, vec);
 }
 return { embeddings, model: meta.model ?? null };
}
