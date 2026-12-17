/**
 * Wikimedia cover-art service.
 *
 * Every game cover in the catalogue is resolved live from Wikipedia (there are
 * no bundled or generated artwork files). The flow is:
 *
 *   1. `action=query&prop=pageimages&pilicense=any` for the article title - the
 *      lead image of a video-game article is its box art. (`pilicense=any` is
 *      required, otherwise the API only returns freely licensed images and
 *      skips the fair-use box art.) Concurrent lookups - e.g. a grid of ten
 *      covers mounting at once - are coalesced into a single batched request.
 *   2. If that article has no lead image (or the exact title does not exist),
 *      search Wikipedia, rank the results against the game title and repeat
 *      the page-image lookup on the best matches.
 *   3. Last resort: parse the article infobox HTML for an image.
 *
 * Results are cached in memory + localStorage so each cover is fetched once.
 * Requests are queued and spaced out because the anonymous Wikipedia API
 * rate-limits bursty clients.
 */
import ImageCache from '../imageCache';
import { extractImageFromHtml, isRelevantWikiResult } from './platforms';
import type { ArtGameRef, GameArtResult } from './types';

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const THUMB_SIZE = 640;
const REQUEST_SPACING_MS = 150;
const BATCH_WINDOW_MS = 30;
const MAX_BATCH_TITLES = 40;
const FAILURE_TTL_MS = 30_000;

interface WikiSearchResult {
  title: string;
}

interface WikiSearchResponse {
  query?: { search?: WikiSearchResult[] };
}

interface WikiPage {
  pageid?: number;
  title?: string;
  missing?: string;
  thumbnail?: { source?: string; width?: number; height?: number };
}

interface WikiQueryResponse {
  query?: {
    pages?: Record<string, WikiPage>;
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
  };
}

interface WikiParseResponse {
  parse?: { text?: { '*': string } };
}

interface LookupResult {
  title: string;
  url: string;
}

interface PendingLookup {
  title: string;
  resolve: (value: LookupResult | null) => void;
  reject: (error: unknown) => void;
}

/** Short-lived memo of failed lookups so a re-render never hammers the API. */
const recentFailures = new Map<string, number>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// One shared queue: serialize + space out every Wikipedia API call.
let queue: Promise<unknown> = Promise.resolve();

function schedule<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.then(
    () => sleep(REQUEST_SPACING_MS),
    () => sleep(REQUEST_SPACING_MS),
  );
  return result;
}

async function queryWikipedia<T>(params: Record<string, string>): Promise<T> {
  const search = new URLSearchParams({ ...params, format: 'json', origin: '*' });
  const url = `${WIKI_API}?${search.toString()}`;

  return schedule(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch(url, { headers: { Accept: 'application/json' } });
        if (response.ok) return (await response.json()) as T;
        const error = new Error(`Wikipedia request failed: ${response.status}`);
        lastError = error;
        // Only retry rate limits / transient server failures.
        if (response.status !== 429 && response.status < 500) throw error;
      } catch (error) {
        lastError = error;
      }
      if (attempt === 0) await sleep(1_500);
    }
    throw lastError instanceof Error ? lastError : new Error('Wikipedia request failed');
  });
}

/** Normalize protocol-relative URLs and HTML entities from the parser output. */
function cleanWikiImageUrl(raw: string): string {
  let url = raw.replace(/&amp;/g, '&').trim();
  if (url.startsWith('//')) url = `https:${url}`;
  // The parser now returns thumb.wikimedia.org; upload.wikimedia.org is the
  // stable, long-cached host for the exact same thumbnail path.
  return url.replace(/^https:\/\/thumb\.wikimedia\.org\//, 'https://upload.wikimedia.org/');
}

function resolveTitleAndCore(
  gameOrTitle: ArtGameRef | string,
  core?: string,
): { gameTitle: string; gameCore: string; lookupTitle: string } {
  if (typeof gameOrTitle === 'object') {
    const game = gameOrTitle;
    let gameTitle = game.title;
    let gameCore = game.core;

    if (game.image && game.image.startsWith('wikimedia:')) {
      const parts = game.image.split(':');
      if (parts.length >= 2) gameTitle = decodeURIComponent(parts[1]);
      gameCore = game.core;
    }
    return { gameTitle, gameCore, lookupTitle: game.wikiTitle || gameTitle };
  }

  return { gameTitle: gameOrTitle, gameCore: core ?? '', lookupTitle: gameOrTitle };
}

/**
 * Resolve one requested title against a batched `pageimages` response,
 * following `normalized` and `redirects` mappings (including `#fragment`).
 */
function pageForRequestedTitle(requested: string, data: WikiQueryResponse): WikiPage | null {
  const normalized = new Map((data.query?.normalized ?? []).map((item) => [item.from, item.to]));
  const redirected = new Map(
    (data.query?.redirects ?? []).map((item) => [item.from, item.to.split('#')[0]]),
  );
  const pagesByTitle = new Map(
    Object.values(data.query?.pages ?? {})
      .filter((page): page is WikiPage & { title: string } => typeof page.title === 'string')
      .map((page) => [page.title, page]),
  );

  const normalizedTitle = normalized.get(requested) ?? requested;
  const finalTitle = redirected.get(normalizedTitle) ?? normalizedTitle;
  const page = pagesByTitle.get(finalTitle) ?? pagesByTitle.get(normalizedTitle);
  if (!page || page.missing !== undefined) return null;
  return page;
}

// Consecutive `lookupPageImage` calls within one tick are gathered into a
// single `titles=A|B|C` request.
let pendingLookups: PendingLookup[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

function flushLookups(): void {
  batchTimer = null;
  const batch = pendingLookups.splice(0, MAX_BATCH_TITLES);
  if (pendingLookups.length > 0) {
    batchTimer = setTimeout(flushLookups, BATCH_WINDOW_MS);
  }
  if (batch.length === 0) return;

  queryWikipedia<WikiQueryResponse>({
    action: 'query',
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: String(THUMB_SIZE),
    pilimit: '50',
    // Fair-use box art is only returned when this is set to "any".
    pilicense: 'any',
    titles: batch.map((item) => item.title).join('|'),
    redirects: '1',
  }).then(
    (data) => {
      for (const item of batch) {
        const page = pageForRequestedTitle(item.title, data);
        const source = page?.thumbnail?.source;
        item.resolve(
          page && source
            ? { title: page.title ?? item.title, url: cleanWikiImageUrl(source) }
            : null,
        );
      }
    },
    (error) => {
      for (const item of batch) item.reject(error);
    },
  );
}

/** Lead image of a Wikipedia article, via the pageimages API (batched). */
function lookupPageImage(title: string): Promise<LookupResult | null> {
  return new Promise<LookupResult | null>((resolve, reject) => {
    pendingLookups.push({ title, resolve, reject });
    if (pendingLookups.length >= MAX_BATCH_TITLES) {
      if (batchTimer !== null) clearTimeout(batchTimer);
      flushLookups();
      return;
    }
    if (batchTimer === null) {
      batchTimer = setTimeout(flushLookups, BATCH_WINDOW_MS);
    }
  });
}

/** Infobox image fallback, via the parse API. */
async function fetchInfoboxImage(title: string): Promise<string | null> {
  const data = await queryWikipedia<WikiParseResponse>({
    action: 'parse',
    page: title,
    prop: 'text',
  });
  const html = data.parse?.text?.['*'];
  const raw = extractImageFromHtml(html);
  return raw ? cleanWikiImageUrl(raw) : null;
}

function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[®™©]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Rank search results against the catalogue title: exact matches first, then
 * titles that begin with it (`Breath of Fire (video game)`), then the rest in
 * Wikipedia's relevance order.
 */
function rankSearchResults(results: WikiSearchResult[], gameTitle: string): string[] {
  const target = normalizeTitle(gameTitle);
  const titles = results.map((result) => result.title);

  const exact = titles.filter((title) => normalizeTitle(title) === target);
  const prefixed = titles.filter(
    (title) =>
      !exact.includes(title) &&
      normalizeTitle(title).startsWith(target) &&
      normalizeTitle(title) !== target,
  );
  const rest = titles.filter((title) => !exact.includes(title) && !prefixed.includes(title));

  return [...exact, ...prefixed, ...rest];
}

/**
 * Fetch a game cover image from Wikipedia/Wikimedia.
 */
export async function fetchCover(
  gameOrTitle: ArtGameRef | string,
  core?: string,
): Promise<GameArtResult> {
  const { gameTitle, gameCore, lookupTitle } = resolveTitleAndCore(gameOrTitle, core);

  if (!gameTitle || !gameCore) {
    throw new Error('Missing game title or core');
  }

  const cacheKey = `wikimedia:${gameTitle}:${gameCore}`;
  const cachedUrl = ImageCache.checkCache(cacheKey);
  if (cachedUrl) {
    return { url: cachedUrl, source: 'wikimedia', fromCache: true, title: gameTitle };
  }

  const failedAt = recentFailures.get(cacheKey);
  if (failedAt && Date.now() - failedAt < FAILURE_TTL_MS) {
    throw new Error('No image found for this game');
  }

  try {
    // 1. Exact article title (or the catalogue's explicit Wikipedia hint).
    let match = await lookupPageImage(lookupTitle);

    // 2. Search fallback, then page image / infobox for the best matches.
    if (!match) {
      const searchData = await queryWikipedia<WikiSearchResponse>({
        action: 'query',
        list: 'search',
        srsearch: `${gameTitle} ${gameCore}`,
        srlimit: '6',
      });
      const results = (searchData.query?.search ?? []).filter((result) =>
        isRelevantWikiResult(result.title, gameCore),
      );
      const candidates = rankSearchResults(results, gameTitle).slice(0, 3);

      for (const candidate of candidates) {
        match = await lookupPageImage(candidate);
        if (match) break;
        const infoboxUrl = await fetchInfoboxImage(candidate);
        if (infoboxUrl) {
          match = { title: candidate, url: infoboxUrl };
          break;
        }
      }
    }

    // 3. Infobox of the exact title, in case pageimages had nothing.
    if (!match) {
      const infoboxUrl = await fetchInfoboxImage(lookupTitle);
      if (infoboxUrl) match = { title: lookupTitle, url: infoboxUrl };
    }

    if (!match) throw new Error('No image found for this game');

    recentFailures.delete(cacheKey);
    ImageCache.saveToLocalStorageCache(cacheKey, match.url, {
      title: match.title,
      source: 'wikimedia',
    });
    return {
      url: match.url,
      source: 'wikimedia',
      fromCache: false,
      title: match.title,
    };
  } catch (error) {
    recentFailures.set(cacheKey, Date.now());
    throw error;
  }
}

/**
 * Handle a stored "wikimedia:<title>" reference.
 */
export async function handleReference(reference: string, game: ArtGameRef): Promise<GameArtResult> {
  const parts = reference.split(':');
  if (parts.length < 2) throw new Error('Invalid wikimedia reference format');

  const cachedUrl = ImageCache.checkCache(reference);
  if (cachedUrl) {
    return { url: cachedUrl, source: 'wikimedia', fromCache: true };
  }

  const title = decodeURIComponent(parts[1]);
  const result = await fetchCover({ ...game, image: undefined, title }, game.core);
  ImageCache.saveToLocalStorageCache(reference, result.url, { title, source: 'wikimedia' });
  return result;
}

export default { fetchCover, handleReference, extractImageFromHtml };
