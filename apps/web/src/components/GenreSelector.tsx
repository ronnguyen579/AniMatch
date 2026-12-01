import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Sparkles, Heart, Brain, Trophy, ShieldAlert, Search, X } from 'lucide-react';

export interface GenreOptionsData {
  totalCount?: number;
  genres: string[];
  nsfwGenres?: string[];
  nsfwCount?: number;
  themes: string[];
  popularThemes?: string[];
  nsfwThemes?: string[];
  popularNsfwThemes?: string[];
  tagCounts?: Record<string, number>;
  nsfwTagCounts?: Record<string, number>;
  demographics: string[];
  types?: string[];
  nsfwTypes?: string[];
  years?: { min: number; max: number };
  artstyles: string[];
}

export interface GenreCluster {
  id: string;
  label: string;
  shortLabel: string;
  accent: 'amber' | 'violet' | 'rose' | 'cyan' | 'emerald' | 'crimson';
  tags: string[];
  nsfwOnly?: boolean;
}

export const GENRE_CLUSTERS: GenreCluster[] = [
  {
    id: 'action',
    label: 'Action & Combat',
    shortLabel: 'Action',
    accent: 'amber',
    tags: [
      'Action', 'Adventure', 'Martial Arts', 'Mecha', 'Military', 'Samurai',
      'Super Power', 'Swordplay', 'Survival', 'Gore', 'Guns', 'Superhero',
      'Battle Royale', 'Ninja', 'Pirates',
    ],
  },
  {
    id: 'fantasy',
    label: 'Fantasy, Isekai & Sci-Fi',
    shortLabel: 'Fantasy / Sci-Fi',
    accent: 'violet',
    tags: [
      'Fantasy', 'Isekai', 'Sci-Fi', 'Space', 'Cyberpunk', 'Supernatural',
      'Mahou Shoujo', 'Magic', 'Demons', 'Vampires', 'Mythology', 'Time Travel',
      'Steampunk', 'Post-Apocalyptic', 'Dystopian', 'Aliens', 'Robots',
      'Urban Fantasy', 'Dragons', 'Reincarnation',
    ],
  },
  {
    id: 'romance',
    label: 'Romance, Comedy & Chill',
    shortLabel: 'Romance / Chill',
    accent: 'rose',
    tags: [
      'Romance', 'Comedy', 'Slice of Life', 'School', 'Harem', 'Reverse Harem',
      'CGDCT', 'Iyashikei', 'Love Polygon', 'Parody', 'Gag Humor', 'Workplace',
      'Gourmet', 'Boys Love', 'Girls Love', 'Coming of Age', 'Romantic Subtext',
      'Tsundere', 'Kemonomimi',
    ],
  },
  {
    id: 'dark',
    label: 'Drama, Mystery & Mind',
    shortLabel: 'Drama / Dark',
    accent: 'cyan',
    tags: [
      'Drama', 'Psychological', 'Mystery', 'Suspense', 'Thriller', 'Horror',
      'Avant Garde', 'Detective', 'Historical', 'Organized Crime', 'Tragedy',
      'Adult Cast', 'Anti-Hero', 'Politics', 'Conspiracy', 'Revenge', 'Philosophy',
    ],
  },
  {
    id: 'culture',
    label: 'Sports, Music & Culture',
    shortLabel: 'Sports / Music',
    accent: 'emerald',
    tags: [
      'Sports', 'Team Sports', 'Music', 'Idols (Female)', 'Idols (Male)', 'Idol',
      'Strategy Game', 'Video Game', 'Racing', 'Performing Arts', 'Visual Arts',
      'Award Winning', 'Anthropomorphic', 'Pets', 'Otaku Culture', 'High Stakes Game',
    ],
  },
  {
    id: 'adult',
    label: '18+ Adult Genres & Popular Tags',
    shortLabel: '18+ Adult',
    accent: 'crimson',
    nsfwOnly: true,
    tags: ['Hentai', 'Erotica', 'Ecchi'],
  },
];

const clusterIcon = (id: string) => {
  switch (id) {
    case 'action': return <Flame size={15} />;
    case 'fantasy': return <Sparkles size={15} />;
    case 'romance': return <Heart size={15} />;
    case 'dark': return <Brain size={15} />;
    case 'culture': return <Trophy size={15} />;
    default: return <ShieldAlert size={15} />;
  }
};

const formatCount = (n?: number) => {
  if (!n || n <= 0) return '';
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
};

/** Unified, categorized visual Genres + Sub-Genres selector.
 * Maps MAL core genres -> selectedGenres and sub-genres -> selectedThemes transparently. */
export function RichGenrePicker({
  options,
  selectedGenres,
  selectedThemes,
  onChangeGenres,
  onChangeThemes,
  nsfwEnabled,
  title = 'GENRES & SUB-GENRES',
  subtitle = 'Chọn kết hợp cả thể loại chính lẫn sub-genre phổ biến (Isekai, Cyberpunk, Harem, Historical, CGDCT…).',
  showDeepThemes = true,
}: {
  options: GenreOptionsData;
  selectedGenres: string[];
  selectedThemes: string[];
  onChangeGenres: (next: string[]) => void;
  onChangeThemes: (next: string[]) => void;
  nsfwEnabled: boolean;
  title?: string;
  subtitle?: string;
  showDeepThemes?: boolean;
}) {
  const [activeCluster, setActiveCluster] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [showAllDeep, setShowAllDeep] = useState(false);

  const coreGenreSet = useMemo(
    () => new Set([...options.genres, ...(nsfwEnabled ? (options.nsfwGenres ?? []) : [])]),
    [options.genres, options.nsfwGenres, nsfwEnabled]
  );
  const allAvailableSet = useMemo(
    () =>
      new Set([
        ...options.genres,
        ...options.themes,
        ...(nsfwEnabled ? [...(options.nsfwGenres ?? []), ...(options.nsfwThemes ?? [])] : []),
      ]),
    [options.genres, options.themes, options.nsfwGenres, options.nsfwThemes, nsfwEnabled]
  );
  const counts = nsfwEnabled ? (options.nsfwTagCounts ?? options.tagCounts ?? {}) : (options.tagCounts ?? {});

  const clusters = useMemo(() => {
    const used = new Set<string>();
    const built = GENRE_CLUSTERS.filter((c) => !c.nsfwOnly || nsfwEnabled)
      .map((c) => {
        let candidateTags = [...c.tags];
        if (c.id === 'adult' && nsfwEnabled) {
          candidateTags = [...new Set([...candidateTags, ...(options.popularNsfwThemes ?? []).slice(0, 18)])];
        }
        const available = candidateTags.filter((t) => allAvailableSet.has(t) && !used.has(t));
        for (const t of available) used.add(t);
        return { ...c, tags: available };
      })
      .filter((c) => c.tags.length > 0);

    // Ensure any MAL core genre not explicitly mapped is still shown
    const leftoverGenres = [...coreGenreSet].filter((g) => !used.has(g)).sort();
    if (leftoverGenres.length > 0) {
      built.push({
        id: 'other',
        label: 'More Genres',
        shortLabel: 'More',
        accent: 'violet',
        tags: leftoverGenres,
      });
      for (const g of leftoverGenres) used.add(g);
    }
    return { built, used };
  }, [allAvailableSet, coreGenreSet, nsfwEnabled, options.popularNsfwThemes]);

  const deepThemes = useMemo(() => {
    const pool = nsfwEnabled
      ? [...new Set([...options.themes, ...(options.nsfwThemes ?? [])])]
      : options.themes;
    return pool
      .filter((t) => !clusters.used.has(t))
      .sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b));
  }, [options.themes, options.nsfwThemes, nsfwEnabled, clusters.used, counts]);

  const isSelected = (tag: string) => selectedGenres.includes(tag) || selectedThemes.includes(tag);
  const toggleTag = (tag: string) => {
    if (coreGenreSet.has(tag)) {
      onChangeGenres(
        selectedGenres.includes(tag)
          ? selectedGenres.filter((x) => x !== tag)
          : [...selectedGenres, tag]
      );
    } else {
      onChangeThemes(
        selectedThemes.includes(tag)
          ? selectedThemes.filter((x) => x !== tag)
          : [...selectedThemes, tag]
      );
    }
  };

  const totalSelected = new Set([...selectedGenres, ...selectedThemes]).size;
  const q = query.trim().toLowerCase();
  const visibleClusters = useMemo(() => {
    const byTab = activeCluster === 'all' ? clusters.built : clusters.built.filter((c) => c.id === activeCluster);
    if (!q) return byTab;
    return byTab
      .map((c) => ({ ...c, tags: c.tags.filter((t) => t.toLowerCase().includes(q)) }))
      .filter((c) => c.tags.length > 0);
  }, [clusters.built, activeCluster, q]);

  const matchingDeep = useMemo(
    () => (q ? deepThemes.filter((t) => t.toLowerCase().includes(q)) : deepThemes),
    [deepThemes, q]
  );

  const selectedList = useMemo(() => [...new Set([...selectedGenres, ...selectedThemes])], [selectedGenres, selectedThemes]);
  const totalCatalogGenres = clusters.built.reduce((sum, c) => sum + c.tags.length, 0);

  return (
    <div className="rich-genre-picker">
      <div className="rgp-head">
        <div>
          <div className="rgp-title-row">
            <h3>{title}</h3>
            <span className="rgp-badge">{totalCatalogGenres} THỂ LOẠI &amp; SUB-GENRES</span>
            {totalSelected > 0 && <span className="rgp-badge active">{totalSelected} ĐÃ CHỌN</span>}
          </div>
          {subtitle && <p className="rgp-sub">{subtitle}</p>}
        </div>
        <label className="rgp-search">
          <Search size={15} />
          <input
            placeholder="Tìm thể loại, Isekai, Mecha, Cyberpunk…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="rgp-clear" aria-label="Xóa tìm kiếm" onClick={() => setQuery('')}>
              <X size={13} />
            </button>
          )}
        </label>
      </div>

      {selectedList.length > 0 && (
        <div className="picked-summary rgp-picked">
          <span>Gu đang chọn:</span>
          {selectedList.map((tag) => (
            <button key={tag} type="button" className="chip picked mini" onClick={() => toggleTag(tag)}>
              {tag} ×
            </button>
          ))}
        </div>
      )}

      <div className="rgp-tabs" role="tablist" aria-label="Nhóm thể loại">
        <button
          type="button"
          role="tab"
          aria-selected={activeCluster === 'all'}
          className={'rgp-tab ' + (activeCluster === 'all' ? 'active' : '')}
          onClick={() => setActiveCluster('all')}
        >
          Tất cả ({totalCatalogGenres})
        </button>
        {clusters.built.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={activeCluster === c.id}
            className={`rgp-tab accent-${c.accent} ${activeCluster === c.id ? 'active' : ''}`}
            onClick={() => setActiveCluster(c.id)}
          >
            {clusterIcon(c.id)}
            <span>{c.shortLabel}</span>
            <small>{c.tags.length}</small>
          </button>
        ))}
      </div>

      <div className="rgp-clusters">
        {visibleClusters.map((cluster) => (
          <section key={cluster.id} className={`genre-cluster accent-${cluster.accent}`}>
            <header className="cluster-head">
              <span className="cluster-icon">{clusterIcon(cluster.id)}</span>
              <strong>{cluster.label}</strong>
              <small>{cluster.tags.length}</small>
            </header>
            <div className="genre-card-grid">
              {cluster.tags.map((tag) => {
                const picked = isSelected(tag);
                const countStr = formatCount(counts[tag]);
                return (
                  <motion.button
                    key={tag}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    className={`genre-card accent-${cluster.accent} ${picked ? 'picked' : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    <span className="gc-name">{tag}</span>
                    {countStr && <span className="gc-count">{countStr}</span>}
                  </motion.button>
                );
              })}
            </div>
          </section>
        ))}
        {visibleClusters.length === 0 && !matchingDeep.length && (
          <p className="picker-help">Không tìm thấy thể loại khớp "{query}".</p>
        )}
      </div>

      {showDeepThemes && matchingDeep.length > 0 && (
        <div className="deep-themes-box">
          <div className="deep-themes-head">
            <div>
              <strong>MÔ TÍP CHUYÊN SÂU &amp; TROPES ({matchingDeep.length})</strong>
              <small>Các chủ đề phụ chi tiết hơn trong database (cũng được engine tính điểm trực tiếp)</small>
            </div>
            {!q && matchingDeep.length > 24 && (
              <button type="button" className="text-link" onClick={() => setShowAllDeep((v) => !v)}>
                {showAllDeep ? '▲ Thu gọn' : `▼ Mở rộng tất cả ${matchingDeep.length}`}
              </button>
            )}
          </div>
          <div className="chipset selectable-chips">
            {(q || showAllDeep ? matchingDeep : matchingDeep.slice(0, 24)).map((tag) => {
              const picked = isSelected(tag);
              const countStr = formatCount(counts[tag]);
              return (
                <button
                  key={tag}
                  type="button"
                  className={'chip ' + (picked ? 'picked' : '')}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                  {countStr ? <em className="chip-num">{countStr}</em> : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
