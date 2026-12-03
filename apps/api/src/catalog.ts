import { getAnimeVisualStyles, isNsfwAnime, isNsfwTag, isVisualStyleTag, normalizeAnimeType, type Anime } from '@animatch/shared';

export interface CatalogOptions {
 totalCount: number;
 genres: string[];
 nsfwGenres: string[];
 nsfwCount: number;
 themes: string[];
 popularThemes: string[];
 nsfwThemes: string[];
 popularNsfwThemes: string[];
 tagCounts: Record<string, number>;
 nsfwTagCounts: Record<string, number>;
 demographics: string[];
 demographicCounts: Record<string, number>;
 types: string[];
 nsfwTypes: string[];
 years: { min: number; max: number };
 artstyles: string[];
 artstyleCount: number;
}

export interface CatalogQuery {
 q?: string;
 genre?: string;
 theme?: string;
 demographic?: string;
 type?: string;
 year?: string;
 sort?: 'default' | 'score' | 'popular' | 'newest' | 'title';
 limit?: number;
 page?: number;
}

function rankByFrequency(items: Anime[], pick: (a: Anime) => string[]): Array<[string, number]> {
 const counts = new Map<string, number>();
 for (const a of items) {
  for (const raw of new Set(pick(a))) {
   if (typeof raw !== 'string') continue;
   const tag = raw.trim();
   if (!tag) continue;
   counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
 }
 return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Build /api/options cleanly separating SFW vs NSFW genres, themes, and types. */
export function buildCatalogOptions(catalog: Anime[]): CatalogOptions {
 const sfwCatalog = catalog.filter(a => !isNsfwAnime(a));
 const nsfwCatalog = catalog.filter(isNsfwAnime);

 const allGenres = [...new Set(catalog.flatMap(a => a.genres.filter(Boolean)))].sort();
 const sfwGenres = allGenres.filter(g => !isNsfwTag(g));
 const nsfwGenres = allGenres.filter(isNsfwTag);

 const sfwThemeRanked = rankByFrequency(sfwCatalog, a => a.themes.filter(t => !isNsfwTag(t)));
 const nsfwThemeRanked = rankByFrequency(nsfwCatalog, a => a.themes.filter(t => !isNsfwTag(t)));

 const sfwThemes = sfwThemeRanked.map(([t]) => t).sort((a, b) => a.localeCompare(b));
 const popularThemes = sfwThemeRanked.slice(0, 32).map(([t]) => t);

 const sfwThemeSet = new Set(sfwThemes);
 const nsfwOnlyThemes = nsfwThemeRanked.map(([t]) => t).filter(t => !sfwThemeSet.has(t)).sort((a, b) => a.localeCompare(b));
 const popularNsfwThemes = nsfwThemeRanked.slice(0, 32).map(([t]) => t);

 const demographicsRanked = rankByFrequency(sfwCatalog, a => a.demographics.filter(d => d && !isNsfwTag(d)));
 const demographics = demographicsRanked.map(([d]) => d).sort((a, b) => a.localeCompare(b));
 const demographicCounts = Object.fromEntries(demographicsRanked);
 const sfwTypes = [...new Set(sfwCatalog.map(a => normalizeAnimeType(a.type)).filter(Boolean))].sort();
 const nsfwTypes = [...new Set(catalog.map(a => normalizeAnimeType(a.type)).filter(Boolean))].sort();

 let minYear = Infinity;
 let maxYear = -Infinity;
 for (const a of catalog) {
  if (a.year && Number.isFinite(a.year) && a.year >= 1950 && a.year <= 2035) {
   if (a.year < minYear) minYear = a.year;
   if (a.year > maxYear) maxYear = a.year;
  }
 }
 if (!Number.isFinite(minYear)) minYear = 1970;
 if (!Number.isFinite(maxYear)) maxYear = new Date().getFullYear();

 const visualCounts = new Map<string, number>();
 for (const a of catalog) {
  for (const tag of new Set(getAnimeVisualStyles(a))) {
   visualCounts.set(tag, (visualCounts.get(tag) ?? 0) + 1);
  }
 }
 const artstyles = [...visualCounts].filter(([tag, n]) => n >= 10 && isVisualStyleTag(tag)).map(([tag]) => tag).sort();

 const sfwTagCounts = Object.fromEntries(rankByFrequency(sfwCatalog, a => [...a.genres, ...a.themes].filter(t => !isNsfwTag(t))));
 const allTagCounts = Object.fromEntries(rankByFrequency(catalog, a => [...a.genres, ...a.themes]));

 return {
  totalCount: sfwCatalog.length,
  genres: sfwGenres,
  nsfwGenres,
  nsfwCount: nsfwCatalog.length,
  themes: sfwThemes,
  popularThemes,
  nsfwThemes: nsfwOnlyThemes,
  popularNsfwThemes,
  tagCounts: sfwTagCounts,
  nsfwTagCounts: allTagCounts,
  demographics,
  demographicCounts,
  types: sfwTypes,
  nsfwTypes,
  years: { min: minYear, max: maxYear },
  artstyles,
  artstyleCount: artstyles.length,
 };
}

/** Match year filter: exact 4-digit year ("2024"), decade ("2020s"), or "classic" (<1990). */
export function matchesYearFilter(year: number | null, filter: string): boolean {
 const f = filter.trim().toLowerCase();
 if (!f) return true;
 if (year === null || !Number.isFinite(year)) return false;
 if (f === 'classic' || f === 'pre-1990') return year < 1990;
 const decadeMatch = /^(\d{4})s$/.exec(f);
 if (decadeMatch) {
  const start = Number(decadeMatch[1]);
  return year >= start && year < start + 10;
 }
 const exact = Number(f);
 if (Number.isInteger(exact) && exact >= 1900 && exact <= 2100) return year === exact;
 return true;
}

/** Filter, sort, and paginate catalog anime for Discover (/api/anime). */
export function queryCatalog(catalog: Anime[], query: CatalogQuery, nsfwEnabled: boolean): { total: number; page: number; limit: number; items: Anime[] } {
 const q = (query.q ?? '').trim().toLowerCase();
 const genre = (query.genre ?? '').trim();
 const theme = (query.theme ?? '').trim();
 const demographic = (query.demographic ?? '').trim();
 const type = (query.type ?? '').trim();
 const normalizedTypeFilter = type ? normalizeAnimeType(type).toLowerCase() : '';
 const year = (query.year ?? '').trim();
 const sort = query.sort ?? 'default';
 const limit = Math.max(1, Math.min(100, query.limit ?? 30));
 const page = Math.max(1, query.page ?? 1);

 let list = nsfwEnabled ? catalog : catalog.filter(a => !isNsfwAnime(a));
 if (q) {
  list = list.filter(a => (a.title + ' ' + a.titleEnglish).toLowerCase().includes(q));
 }
 if (genre) {
  list = list.filter(a => a.genres.includes(genre) || a.themes.includes(genre));
 }
 if (theme) {
  list = list.filter(a => a.themes.includes(theme));
 }
 if (demographic) {
  list = list.filter(a => a.demographics.includes(demographic));
 }
 if (normalizedTypeFilter) {
  list = list.filter(a => normalizeAnimeType(a.type).toLowerCase() === normalizedTypeFilter);
 }
 if (year) {
  list = list.filter(a => matchesYearFilter(a.year, year));
 }

 if (sort !== 'default') {
  list = [...list];
  if (sort === 'score') {
   list.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || (a.popularity ?? 999999) - (b.popularity ?? 999999) || a.id - b.id);
  } else if (sort === 'popular') {
   list.sort((a, b) => {
    const pa = a.popularity && a.popularity > 0 ? a.popularity : 999999;
    const pb = b.popularity && b.popularity > 0 ? b.popularity : 999999;
    return pa - pb || (b.score ?? -1) - (a.score ?? -1) || a.id - b.id;
   });
  } else if (sort === 'newest') {
   list.sort((a, b) => (b.year ?? -1) - (a.year ?? -1) || (b.score ?? -1) - (a.score ?? -1) || a.id - b.id);
  } else if (sort === 'title') {
   list.sort((a, b) => a.title.localeCompare(b.title));
  }
 }

 const start = (page - 1) * limit;
 return {
  total: list.length,
  page,
  limit,
  items: list.slice(start, start + limit),
 };
}
