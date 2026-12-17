/**
 * ImageCache Service
 *
 * Ported from the original Next.js site. Centralises cover-art caching so the
 * art-grabbing services share the same memory + localStorage layers.
 */

const memoryCache = new Map<string, string>();
const STORAGE_PREFIX = 'cover_';

/** Default local image if nothing else is available. */
export const DEFAULT_IMAGE = '/game/default-image.png';

/** Backup default if even that fails (inline SVG placeholder). */
export const HARDCODED_DEFAULT =
  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjMmQzMjM4Ii8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIyNCIgZmlsbD0iI2ZmYTUwMCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZG9taW5hbnQtYmFzZWxpbmU9Im1pZGRsZSI+R2FtZSBDb3ZlcnM8L3RleHQ+PC9zdmc+';

export interface CacheMetadata {
  title?: string;
  source?: string;
  [key: string]: unknown;
}

export interface CachedCover {
  key: string;
  gameName: string;
  console: string;
  date: string;
  timestamp: number;
  url: string;
  source: string;
}

export function getFromMemoryCache(key: string): string | null {
  return memoryCache.get(key) ?? null;
}

export function setInMemoryCache(key: string, url: string): void {
  memoryCache.set(key, url);
}

export function getFromLocalStorageCache(key: string): string | null {
  try {
    if (typeof window !== 'undefined') {
      const cachedData = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (cachedData) {
        const { url } = JSON.parse(cachedData) as { url?: string };
        return url ?? null;
      }
    }
  } catch (err) {
    console.error('[ImageCache] Error reading from localStorage:', err);
  }
  return null;
}

export function saveToLocalStorageCache(key: string, url: string, metadata: CacheMetadata = {}): void {
  try {
    if (typeof window !== 'undefined') {
      const data = {
        url,
        timestamp: Date.now(),
        ...metadata,
      };
      localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(data));
      memoryCache.set(key, url);
    }
  } catch (err) {
    console.error('[ImageCache] Error saving to localStorage:', err);
  }
}

export function checkCache(key: string): string | null {
  const memoryResult = getFromMemoryCache(key);
  if (memoryResult) return memoryResult;

  const localStorageResult = getFromLocalStorageCache(key);
  if (localStorageResult) {
    setInMemoryCache(key, localStorageResult);
    return localStorageResult;
  }
  return null;
}

interface CacheableGame {
  image?: string;
  title?: string;
  core?: string;
}

export function isImageCached(game: CacheableGame | null | undefined, source = 'wikimedia'): boolean {
  if (!game) return false;

  const possibleKeys: string[] = [];

  if (game.image) {
    if (game.image.startsWith('http')) possibleKeys.push(`web-url:${game.image}`);
    if (
      game.image.startsWith('wikimedia:') ||
      game.image.startsWith('tgdb:') ||
      game.image.startsWith('screenscraper:')
    ) {
      possibleKeys.push(game.image);
    }
    if (game.image.startsWith('cache:')) return true;
  }

  if (game.title && game.core) {
    possibleKeys.push(`${source}:${game.title}:${game.core}`);
    if (source !== 'wikimedia') possibleKeys.push(`wikimedia:${game.title}:${game.core}`);
    if (source !== 'tgdb') possibleKeys.push(`tgdb:${game.title}:${game.core}`);
    if (source !== 'screenscraper') possibleKeys.push(`screenscraper:${game.title}:${game.core}`);
  }

  return possibleKeys.some((key) => checkCache(key) !== null);
}

export function createCacheKey(game: CacheableGame, source: string): string | null {
  if (game.image) {
    if (game.image.startsWith('http')) return `web-url:${game.image}`;
    if (
      game.image.startsWith('wikimedia:') ||
      game.image.startsWith('tgdb:') ||
      game.image.startsWith('screenscraper:')
    ) {
      return game.image;
    }
  }
  if (game.title && game.core) return `${source}:${game.title}:${game.core}`;
  return null;
}

export function getAllCachedCovers(): CachedCover[] {
  try {
    if (typeof window === 'undefined') return [];

    const covers: CachedCover[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(STORAGE_PREFIX)) continue;

      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const item = JSON.parse(raw) as { url: string; timestamp?: number };
        let source: string;
        let gameName: string;
        let consoleName: string;

        if (key.startsWith(`${STORAGE_PREFIX}web-url:`)) {
          source = 'web-url';
          gameName = 'Unknown';
          consoleName = 'unknown';
          try {
            gameName = new URL(item.url).hostname;
          } catch {
            /* not a parseable URL */
          }
        } else {
          const parts = key.replace(STORAGE_PREFIX, '').split(':');
          source = parts[0] || 'unknown';
          gameName = decodeURIComponent(parts[1] || '');
          consoleName = parts[2] || 'unknown';
        }

        const timestamp = item.timestamp ?? 0;
        covers.push({
          key,
          gameName: gameName || 'Unknown',
          console: consoleName || 'unknown',
          date: timestamp ? new Date(timestamp).toLocaleDateString() : 'Unknown',
          timestamp,
          url: item.url,
          source: source || 'unknown',
        });
      } catch (err) {
        console.error('[ImageCache] Error parsing cache item:', err);
      }
    }

    covers.sort((a, b) => b.timestamp - a.timestamp);
    return covers;
  } catch (err) {
    console.error('[ImageCache] Error loading cached covers:', err);
    return [];
  }
}

export default {
  getFromMemoryCache,
  setInMemoryCache,
  getFromLocalStorageCache,
  saveToLocalStorageCache,
  checkCache,
  isImageCached,
  createCacheKey,
  getAllCachedCovers,
  DEFAULT_IMAGE,
  HARDCODED_DEFAULT,
};
