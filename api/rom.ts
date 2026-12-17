/**
 * Serverless ROM relay - `GET /api/rom?slug=<slug>`.
 *
 * Runs as a Vercel Function (Node.js runtime) in production and is served by a
 * matching Vite dev/preview middleware locally, so the exact same code path is
 * exercised in both environments.
 *
 * Why this exists: the upstream archive mirror does not send CORS headers, so
 * the browser cannot fetch ROMs from it directly. This relay:
 *   1. accepts only allow-listed slugs from the atlas-derived catalogue
 *      (never an arbitrary URL - no open proxy),
 *   2. fetches the verified 7z archive from the upstream mirror,
 *   3. validates it really is a 7z archive (the mirror answers unknown paths
 *      with an HTML page and HTTP 200),
 *   4. returns the bytes with permissive CORS + CDN caching headers.
 *
 * EmulatorJS (loaded from its official CDN) then downloads the archive from
 * this same-origin endpoint and extracts the ROM in the browser via WASM.
 *
 * NOTE: this file is intentionally self-contained (no runtime imports) so the
 * Vercel Function bundle needs no cross-directory module resolution. The
 * catalogue below mirrors `src/romCatalog.ts`; `vite.config.ts` asserts the two
 * stay identical on every dev run and build.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

type EmulatorSystem = 'snes' | 'gba' | 'segaMD';

export interface RelayRomSource {
  system: EmulatorSystem;
  /** Verified live path of the 7z archive on the upstream mirror. */
  path: string;
  /** CRC32 of the extracted ROM (upper-case hex), echoed as `X-Rom-Crc32`. */
  crc32: string;
  /** Size of the 7z archive in bytes. */
  archiveBytes: number;
}

/** Allow-list of relayable ROMs. Keep in sync with `src/romCatalog.ts`. */
export const ROM_SOURCES: Record<string, RelayRomSource> = {
  'chrono-trigger': {
    system: 'snes',
    path: '/Nintendo/Super Famicom/Chrono Trigger (USA).7z',
    crc32: '2D206BF7',
    archiveBytes: 2_858_709,
  },
  earthbound: {
    system: 'snes',
    path: '/Nintendo/Super Famicom/EarthBound (USA).7z',
    crc32: 'DC9BB451',
    archiveBytes: 1_802_291,
  },
  'final-fantasy-vi': {
    system: 'snes',
    path: '/Nintendo/Super Famicom/Final Fantasy III (USA).7z',
    crc32: 'A27F1C7A',
    archiveBytes: 2_055_931,
  },
  'secret-of-mana': {
    system: 'snes',
    path: '/Nintendo/Super Famicom/Secret of Mana (USA).7z',
    crc32: 'D0176B24',
    archiveBytes: 1_222_824,
  },
  'phantasy-star-iv': {
    system: 'segaMD',
    path: '/SEGA/Mega Drive - Genesis/Phantasy Star IV (USA).7z',
    crc32: 'FE236442',
    archiveBytes: 2_226_976,
  },
  'shining-force-ii': {
    system: 'segaMD',
    path: '/SEGA/Mega Drive - Genesis/Shining Force II (USA).7z',
    crc32: '4815E075',
    archiveBytes: 1_415_923,
  },
  'beyond-oasis': {
    system: 'segaMD',
    path: '/SEGA/Mega Drive - Genesis/Beyond Oasis (USA).7z',
    crc32: 'C4728225',
    archiveBytes: 1_593_587,
  },
  'final-fantasy-iv-advance': {
    system: 'gba',
    path: '/Nintendo/Game Boy Advance/Final Fantasy IV Advance (USA).7z',
    crc32: 'FEEEBDE4',
    archiveBytes: 3_973_859,
  },
  'breath-of-fire': {
    system: 'gba',
    path: '/Nintendo/Game Boy Advance/Breath of Fire (USA).7z',
    crc32: 'F06422A8',
    archiveBytes: 1_496_540,
  },
  'lufia-ruins-of-lore': {
    system: 'gba',
    path: '/Nintendo/Game Boy Advance/Lufia - The Ruins of Lore (USA).7z',
    crc32: 'DE5FFCBC',
    archiveBytes: 4_145_828,
  },
};

/** Hard cap kept below Vercel's 4.5 MB buffered response body limit. */
const MAX_ARCHIVE_BYTES = 4_500_000;
/** Keep the upstream fetch comfortably inside the function's max duration. */
const UPSTREAM_TIMEOUT_MS = 25_000;
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const SEVEN_ZIP_MAGIC = [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c];
const UPSTREAM_ORIGIN = 'https://lolroms.com';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Content-Disposition, X-Rom-Crc32',
  'Access-Control-Max-Age': '86400',
};

/** Build the direct archive URL on the upstream mirror from a catalogue path. */
function upstreamArchiveUrl(path: string): string {
  const segments = path.replace(/^\/+/, '').split('/');
  return `${UPSTREAM_ORIGIN}/${segments.map(encodeURIComponent).join('/')}`;
}

/** Prototype-safe allow-list lookup. */
function getRomSource(slug: string): RelayRomSource | undefined {
  return Object.prototype.hasOwnProperty.call(ROM_SOURCES, slug) ? ROM_SOURCES[slug] : undefined;
}

function has7zMagic(bytes: Uint8Array): boolean {
  return SEVEN_ZIP_MAGIC.every((byte, i) => bytes[i] === byte);
}

function sendJson(res: ServerResponse, status: number, body: Record<string, unknown>, extraHeaders: Record<string, string> = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(payload)),
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(payload);
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { ...CORS_HEADERS, 'Content-Length': '0' });
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'method_not_allowed', allowed: ['GET', 'HEAD', 'OPTIONS'] }, { Allow: 'GET, HEAD, OPTIONS' });
    return;
  }

  const url = new URL(req.url ?? '/', 'http://localhost');
  const slug = url.searchParams.get('slug') ?? '';
  const source = getRomSource(slug);
  if (!source) {
    sendJson(res, 404, { error: 'unknown_rom', slug, available: 'See src/romCatalog.ts for allow-listed slugs.' });
    return;
  }

  const download = url.searchParams.get('download') === '1';
  const upstream = upstreamArchiveUrl(source.path);

  try {
    const upstreamRes = await fetch(upstream, {
      headers: { 'User-Agent': BROWSER_UA, Accept: '*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstreamRes.ok) {
      res.setHeader('X-Rom-Upstream-Status', String(upstreamRes.status));
      sendJson(res, 502, { error: 'upstream_error', slug, upstreamStatus: upstreamRes.status });
      return;
    }

    const contentType = upstreamRes.headers.get('content-type') ?? '';
    const declaredLength = Number(upstreamRes.headers.get('content-length') ?? '0');
    if (contentType.toLowerCase().includes('text/html') || declaredLength > MAX_ARCHIVE_BYTES) {
      sendJson(res, 502, {
        error: 'upstream_not_archive',
        slug,
        contentType,
        declaredLength: Number.isFinite(declaredLength) ? declaredLength : undefined,
      });
      return;
    }

    const archive = Buffer.from(await upstreamRes.arrayBuffer());
    if (archive.length === 0 || archive.length > MAX_ARCHIVE_BYTES || !has7zMagic(archive)) {
      sendJson(res, 502, {
        error: 'upstream_not_archive',
        slug,
        bytes: archive.length,
        magic: archive.subarray(0, 6).toString('hex'),
      });
      return;
    }

    const headers: Record<string, string> = {
      ...CORS_HEADERS,
      'Content-Type': 'application/x-7z-compressed',
      'Content-Length': String(archive.length),
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${slug}.7z"`,
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      'X-Content-Type-Options': 'nosniff',
      'X-Rom-Crc32': source.crc32,
      'X-Rom-System': source.system,
    };

    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : archive);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[api/rom] upstream fetch failed for ${slug}:`, message);
    sendJson(res, 504, { error: 'upstream_unreachable', slug, message });
  }
}
