/**
 * Shared helpers used by the Wikipedia/Wikimedia art-grabbing logic.
 * Ported from the old site's GameImage / EnhancedGameCover components.
 */

/** Maps the Vite catalog's console ids (SNES, PSX, ...) to core slugs. */
export function consoleToCore(consoleId: string | undefined | null): string {
  if (!consoleId) return '';
  const map: Record<string, string> = {
    NES: 'nes',
    SNES: 'snes',
    GBA: 'gba',
    GEN: 'genesis',
    SAT: 'saturn',
    DC: 'dreamcast',
    PSX: 'psx',
  };
  return map[consoleId.toUpperCase()] ?? consoleId.toLowerCase().trim();
}

const WIKI_CONSOLE_TITLES = new Set([
  'game boy advance',
  'gba',
  'nintendo entertainment system',
  'nes',
  'super nintendo entertainment system',
  'snes',
  'nintendo 64',
  'n64',
  'game boy',
  'gb',
  'game boy color',
  'gbc',
  'playstation',
  'psx',
  'playstation portable',
  'psp',
  'sega genesis',
  'genesis',
  'mega drive',
  'sega cd',
  'segacd',
  'sega saturn',
  'saturn',
  'dreamcast',
  'sega dreamcast',
  'nintendo ds',
  'nds',
]);

/** Filters out list pages and bare console articles from Wikipedia results. */
export function isRelevantWikiResult(title: string, core: string): boolean {
  const lower = title.toLowerCase();
  if (lower.startsWith('list of')) return false;
  if (lower === core.toLowerCase()) return false;
  if (lower === 'video game' || lower === 'role-playing video game') return false;
  return !WIKI_CONSOLE_TITLES.has(lower);
}

/**
 * Extracts the infobox cover image from Wikipedia's parsed HTML.
 * Ported verbatim from the old site's GameImage / EnhancedGameCover component.
 */
export function extractImageFromHtml(html: string | null | undefined): string | null {
  if (!html) return null;

  const infoboxPatterns = [
    /<table class="[^"]*infobox[^"]*vg[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
    /<table class="[^"]*infobox[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
    /<table class="[^"]*infobox[^"]*vevent[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
    /<table class="[^"]*infobox[^"]*game[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
    /<table class="[^"]*infobox[^"]*software[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
  ];

  let infoboxHtml: string | null = null;
  for (const pattern of infoboxPatterns) {
    const match = html.match(pattern);
    if (match && match[0]) {
      infoboxHtml = match[0];
      break;
    }
  }
  if (!infoboxHtml) return null;

  const rows = infoboxHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi);
  if (rows && rows.length >= 2) {
    const imageMatch = rows[1].match(/<img[^>]*src="([^"]*)"[^>]*>/i);
    if (imageMatch && imageMatch[1]) {
      let imageUrl = imageMatch[1];
      if (imageUrl.startsWith('//')) imageUrl = `https:${imageUrl}`;
      return imageUrl;
    }
  }

  const imageMatch = infoboxHtml.match(/<img[^>]*src="([^"]*)"[^>]*>/i);
  if (imageMatch && imageMatch[1]) {
    let imageUrl = imageMatch[1];
    if (imageUrl.startsWith('//')) imageUrl = `https:${imageUrl}`;
    return imageUrl;
  }

  return null;
}
