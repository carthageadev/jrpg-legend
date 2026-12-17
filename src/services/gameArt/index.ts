/**
 * Game art grabber - single entry point.
 *
 * Only the trusted Wikipedia/Wikimedia pipeline is kept (ported from the old
 * site's GameImage / EnhancedGameCover logic): search Wikipedia, read the
 * parsed infobox HTML, extract the cover image, fall back to the page
 * thumbnail API, and cache results in memory + localStorage.
 */
import ImageCache from '../imageCache';
import { consoleToCore } from './platforms';
import * as wikimedia from './wikimedia';
import type { ArtGameRef, ArtSource, ArtSourcePreference, GameArtResult, GameLike } from './types';

export { consoleToCore, extractImageFromHtml } from './platforms';
export { handleReference as handleWikimediaReference, fetchCover as fetchWikimediaCover } from './wikimedia';
export * from './types';
export { default as ImageCache } from '../imageCache';

/** Kept for API compatibility with callers that pass an "auto" preference. */
export const AUTO_SOURCE_ORDER: ArtSource[] = ['wikimedia'];

function toRef(gameOrTitle: ArtGameRef | string, core?: string): ArtGameRef {
  if (typeof gameOrTitle === 'string') {
    return { title: gameOrTitle, core: core ?? '' };
  }
  return { ...gameOrTitle, core: gameOrTitle.core || core || '' };
}

/**
 * Fetch cover art for a game from Wikipedia/Wikimedia.
 *
 * @param gameOrTitle Game object ({ title, core, image? }) or a bare title.
 * @param core Platform slug (snes, psx, ...) when passing a bare title.
 * @param _preferred Kept for signature compatibility; only Wikimedia is used.
 */
export async function fetchGameCover(
  gameOrTitle: ArtGameRef | string,
  core?: string,
  _preferred: ArtSourcePreference = 'auto',
): Promise<GameArtResult> {
  const ref = toRef(gameOrTitle, core);

  if (!ref.title) throw new Error('Missing game title');
  if (!ref.core) throw new Error('Missing game core');

  if (ref.image?.startsWith('wikimedia:')) {
    try {
      return await wikimedia.handleReference(ref.image, ref);
    } catch {
      /* fall through to a fresh title lookup */
    }
  } else if (ref.image?.startsWith('http')) {
    return { url: ref.image, source: 'wikimedia', fromCache: true };
  }

  const cached = ImageCache.checkCache(`wikimedia:${ref.title}:${ref.core}`);
  if (cached) return { url: cached, source: 'wikimedia', fromCache: true, title: ref.title };

  return wikimedia.fetchCover(ref);
}

/**
 * Convenience wrapper for the Vite catalog's Game objects, which store the
 * console as "SNES" / "PSX" / ... rather than an emulator core slug.
 */
export async function fetchGameArt(
  game: GameLike,
  preferred: ArtSourcePreference = 'auto',
): Promise<GameArtResult> {
  const core = consoleToCore(game.console ?? game.core);
  return fetchGameCover(
    { title: game.title, core, image: game.image, wikiTitle: game.wikiTitle },
    undefined,
    preferred,
  );
}

/** Synchronous cache lookup for a game (for instant first paint / fallbacks). */
export function getCachedGameArt(game: GameLike): string | null {
  const core = consoleToCore(game.console ?? game.core);

  if (game.image?.startsWith('http')) return game.image;
  if (game.image?.startsWith('wikimedia:')) {
    const hit = ImageCache.checkCache(game.image);
    if (hit) return hit;
  }

  return ImageCache.checkCache(`wikimedia:${game.title}:${core}`);
}

export default {
  fetchGameCover,
  fetchGameArt,
  getCachedGameArt,
};
