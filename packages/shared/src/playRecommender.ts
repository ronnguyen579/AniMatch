import type {
  PlayInteractiveTuning,
  PlayNicheCollection,
  PlayVnItem,
} from './index.js';

export const DEFAULT_PLAY_TUNING: PlayInteractiveTuning = {
  nicheLevel: 38,
  recencyLevel: 58,
  lengthBucket: 'any',
  dnaWeight: 62,
  seedIds: [],
  collectionId: null,
};

export interface PlayScoringContext {
  topGenres: string[];
  topThemes: string[];
  savedPositiveIds?: string[];
  passedIds?: string[];
  feedbackTagWeights?: Record<string, number>;
  feedbackLengthWeights?: Record<string, number>;
}

export interface PlayInteractiveResult {
  items: PlayVnItem[];
  collections: PlayNicheCollection[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function matchesLengthBucket(lengthCode: number, bucket: PlayInteractiveTuning['lengthBucket']): boolean {
  if (bucket === 'any') return true;
  if (bucket === 'short') return lengthCode <= 2;
  if (bucket === 'medium') return lengthCode === 3;
  return lengthCode >= 4;
}

function tagSet(item: Pick<PlayVnItem, 'genres' | 'themes'>): Set<string> {
  return new Set([...item.genres, ...item.themes].map((x) => x.toLowerCase()));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Steam-style Interactive Recommender + itch.io Niche Collection Cross-Pollination.
 * Pure, deterministic, shared between API and Web for 0ms real-time slider re-ranking.
 */
export function scorePlayInteractive(
  allItemsInput: PlayVnItem[],
  allCollectionsInput: PlayNicheCollection[] | undefined,
  ctx: PlayScoringContext,
  tuningInput?: Partial<PlayInteractiveTuning>
): PlayInteractiveResult {
  const allItems = Array.isArray(allItemsInput) ? allItemsInput : [];
  const allCollections = Array.isArray(allCollectionsInput) ? allCollectionsInput : [];
  const tuning: PlayInteractiveTuning = {
    ...DEFAULT_PLAY_TUNING,
    ...tuningInput,
    seedIds: Array.isArray(tuningInput?.seedIds) ? tuningInput.seedIds.slice(0, 3) : [],
    collectionId: tuningInput?.collectionId ?? null,
  };

  const dnaPool = new Set([...(ctx.topGenres ?? []), ...(ctx.topThemes ?? [])].map((x) => x.toLowerCase()));
  const savedSet = new Set(ctx.savedPositiveIds ?? []);
  const passedSet = new Set(ctx.passedIds ?? []);
  const seedSet = new Set(tuning.seedIds);
  const tagWeights = ctx.feedbackTagWeights ?? {};
  const lengthWeights = ctx.feedbackLengthWeights ?? {};

  const itemById = new Map(allItems.map((it) => [it.id, it]));
  const seedItems = tuning.seedIds.map((id) => itemById.get(id)).filter((x): x is PlayVnItem => Boolean(x));
  const seedTagSets = seedItems.map((s) => ({ item: s, tags: tagSet(s) }));

  // Build anchor set for itch.io-style niche collection cross-pollination:
  // pinned seeds + user's liked/played VNs + VNs inside user-owned collections.
  const anchorIds = new Set<string>([...seedSet, ...savedSet]);
  for (const col of allCollections) {
    if (col.isUserOwned) {
      for (const id of col.itemIds) anchorIds.add(id);
    }
  }

  // Compute collection co-occurrence map (smaller niche collections carry sharper signal).
  const crossScoreByVn = new Map<string, { score: number; via: Set<string> }>();
  const scoredCollections: PlayNicheCollection[] = allCollections.map((col) => {
    const validIds = col.itemIds.filter((id) => itemById.has(id));
    const overlapCount = validIds.filter((id) => anchorIds.has(id)).length;
    const tagHits = col.nicheTags.filter((t) => dnaPool.has(t.toLowerCase())).length;
    const dnaMatch = Math.min(1, tagHits / 2.2);
    const colMatchScore = clamp(
      Math.round((0.52 * dnaMatch + 0.36 * Math.min(1, overlapCount / 2) + 0.12) * 100),
      55,
      99
    );

    if (overlapCount > 0) {
      const inverseSize = 1 / Math.sqrt(Math.max(2, validIds.length));
      // Other users' or curated niche shelves get a slight cross-pollination bonus
      const shelfWeight = col.isUserOwned ? 0.85 : 1.18;
      const delta = overlapCount * inverseSize * shelfWeight * 0.42;
      for (const id of validIds) {
        if (seedSet.has(id)) continue;
        const entry = crossScoreByVn.get(id) ?? { score: 0, via: new Set<string>() };
        entry.score += delta;
        entry.via.add(col.title);
        crossScoreByVn.set(id, entry);
      }
    }

    return {
      ...col,
      itemIds: validIds,
      overlapCount,
      matchScore: colMatchScore,
    };
  });

  scoredCollections.sort(
    (a, b) =>
      Number(Boolean(b.isUserOwned)) - Number(Boolean(a.isUserOwned)) ||
      (b.overlapCount ?? 0) - (a.overlapCount ?? 0) ||
      (b.matchScore ?? 0) - (a.matchScore ?? 0)
  );

  // Build item -> collectionIds reverse index
  const collectionsByItem = new Map<string, string[]>();
  for (const col of scoredCollections) {
    for (const id of col.itemIds) {
      const list = collectionsByItem.get(id) ?? [];
      if (!list.includes(col.id)) list.push(col.id);
      collectionsByItem.set(id, list);
    }
  }

  const targetPop = 1 - clamp(tuning.nicheLevel, 0, 100) / 100;
  const targetRecency = clamp(tuning.recencyLevel, 0, 100) / 100;
  const dnaRatio = clamp(tuning.dnaWeight, 0, 100) / 100;

  const activeCollection = tuning.collectionId
    ? scoredCollections.find((c) => c.id === tuning.collectionId) ?? null
    : null;
  const activeCollectionSet = activeCollection ? new Set(activeCollection.itemIds) : null;

  const scoredItems: PlayVnItem[] = allItems.map((rawItem) => {
    const voteCount = Number.isFinite(Number(rawItem.voteCount)) ? Number(rawItem.voteCount) : 150;
    const lengthCode = Number.isFinite(Number(rawItem.lengthCode)) ? Number(rawItem.lengthCode) : 3;
    const popularityTier: PlayVnItem['popularityTier'] =
      rawItem.popularityTier ?? (voteCount >= 1200 ? 'mainstream' : voteCount >= 260 ? 'cult' : 'niche');
    const item: PlayVnItem = {
      ...rawItem,
      voteCount,
      lengthCode,
      popularityTier,
      genres: Array.isArray(rawItem.genres) ? rawItem.genres : [],
      themes: Array.isArray(rawItem.themes) ? rawItem.themes : [],
      platforms: Array.isArray(rawItem.platforms) ? rawItem.platforms : ['WIN'],
      screenshots: Array.isArray(rawItem.screenshots) ? rawItem.screenshots : [],
      heroImageUrl: rawItem.heroImageUrl || rawItem.screenshots?.[0]?.url || rawItem.imageUrl || '',
      reviews: Array.isArray(rawItem.reviews) ? rawItem.reviews : [],
      reviewSummary: rawItem.reviewSummary ?? { positiveRatio: null, totalCount: 0, highlights: [] },
      collectionIds: Array.isArray(rawItem.collectionIds) ? rawItem.collectionIds : [],
    };
    const allTags = [...item.genres, ...item.themes];
    const matchedTags = allTags.filter((t) => dnaPool.has(t.toLowerCase())).slice(0, 5);
    const dnaScore = Math.min(1, matchedTags.length / 3);

    const qualityScore = item.score ? clamp((item.score - 6.0) / 3.4, 0, 1) : 0.58;
    const popNorm = clamp((Math.log10(Math.max(10, item.voteCount)) - 1.2) / 2.8, 0, 1);
    const popAlign = 1 - Math.abs(popNorm - targetPop);
    const nicheBonus = tuning.nicheLevel >= 65 && item.popularityTier === 'niche' ? 0.1 : 0;

    const year = item.year ?? 2015;
    const yearNorm = clamp((year - 1999) / 27, 0, 1);
    const eraAlign = 1 - Math.abs(yearNorm - targetRecency);

    const fbTagScore = clamp(
      item.genres.reduce((s, g) => s + (tagWeights[g] ?? 0), 0) * 0.08 +
        (lengthWeights[item.lengthLabel] ?? 0) * 0.05,
      -0.25,
      0.28
    );

    // Seed Anchor similarity ("Because you pinned...")
    let seedSim = 0;
    let bestSeedTitle: string | null = null;
    if (seedTagSets.length > 0) {
      const candTags = tagSet(item);
      for (const s of seedTagSets) {
        if (s.item.id === item.id) {
          seedSim = Math.max(seedSim, 0.92);
          continue;
        }
        const tagSim = jaccard(candTags, s.tags);
        const lenSim = 1 - Math.abs(item.lengthCode - s.item.lengthCode) / 4;
        const sim = tagSim * 0.8 + lenSim * 0.2;
        if (sim > seedSim) {
          seedSim = sim;
          bestSeedTitle = s.item.title;
        }
      }
    }

    const crossRaw = crossScoreByVn.get(item.id);
    const crossNorm = crossRaw ? clamp(crossRaw.score, 0, 0.42) : 0;
    const crossBoost =
      crossRaw && crossRaw.via.size > 0
        ? {
            score: Math.round(crossNorm * 100),
            viaCollections: [...crossRaw.via].slice(0, 3),
          }
        : undefined;

    const lengthFit = matchesLengthBucket(item.lengthCode, tuning.lengthBucket) ? 0.1 : -0.22;
    const passPenalty = passedSet.has(item.id) ? -0.35 : 0;

    // Combine Steam-like slider axes + Anime DNA + Seed Anchors + itch.io Collection Cross-Pollination
    const dnaComponent = dnaScore * (0.14 + 0.24 * dnaRatio);
    const feedbackComponent = (fbTagScore + crossNorm * 0.85 + seedSim * 0.34) * (1.05 - 0.35 * dnaRatio);
    const sliderComponent = popAlign * 0.24 + nicheBonus + eraAlign * 0.15 + qualityScore * 0.22 + lengthFit;

    const rawTotal = dnaComponent + feedbackComponent + sliderComponent + passPenalty;
    const matchScore = clamp(Math.round(rawTotal * 100), 42, 99);

    // Build crisp editorial explanation
    const reasons: string[] = [];
    if (crossBoost?.viaCollections.length) {
      reasons.push(`Gợi ý chéo từ shelf niche "${crossBoost.viaCollections[0]}"`);
    }
    if (bestSeedTitle && seedSim >= 0.28) {
      reasons.push(`cùng mạch với ${bestSeedTitle}`);
    }
    if (matchedTags.length) {
      reasons.push(`khớp DNA ${matchedTags.slice(0, 3).join(' · ')}`);
    }
    if (tuning.nicheLevel >= 65 && item.popularityTier === 'niche') {
      reasons.push(`hidden gem (${item.voteCount} votes VNDB)`);
    } else if (tuning.nicheLevel <= 30 && item.popularityTier === 'mainstream') {
      reasons.push(`tác phẩm kinh điển (${item.voteCount.toLocaleString()} votes)`);
    }

    const explanation =
      reasons.length > 0
        ? `${reasons.join(' · ')} (★ ${item.score?.toFixed(2) ?? 'N/A'}/10).`
        : `Visual Novel trên VNDB (${item.lengthLabel}, ★ ${item.score?.toFixed(2) ?? 'N/A'}/10).`;

    return {
      ...item,
      matchScore,
      matchedTags,
      explanation,
      collectionIds: collectionsByItem.get(item.id) ?? [],
      crossCollectionBoost: crossBoost,
    };
  });

  // Apply explicit collection / length filtering while gracefully keeping results non-empty
  let filtered = scoredItems;
  if (activeCollectionSet) {
    const inCol = filtered.filter((x) => activeCollectionSet.has(x.id));
    if (inCol.length > 0) filtered = inCol;
  }
  if (tuning.lengthBucket !== 'any') {
    const inLen = filtered.filter((x) => matchesLengthBucket(x.lengthCode, tuning.lengthBucket));
    if (inLen.length > 0) filtered = inLen;
  }

  filtered.sort((a, b) => {
    // Keep pinned seed anchors slightly below new discoveries unless searching specifically
    const aPass = passedSet.has(a.id) ? 1 : 0;
    const bPass = passedSet.has(b.id) ? 1 : 0;
    if (aPass !== bPass) return aPass - bPass;
    return b.matchScore - a.matchScore || (b.score ?? 0) - (a.score ?? 0);
  });

  return {
    items: filtered,
    collections: scoredCollections,
  };
}
