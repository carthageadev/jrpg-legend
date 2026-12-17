/**
 * Server-side ROM catalogue - the single source of truth shared by the
 * serverless relay (`api/rom.ts`) and the hardcoded website catalogue
 * (`src/data.ts`).
 *
 * Every entry was picked from the atlas ROM index (D:\Github\atlas,
 * data/roms.json.gz) and verified end-to-end: the upstream 7z archive was
 * downloaded, extracted and its ROM CRC32 recorded below.
 *
 * `path` is the live archive path on the upstream mirror. The atlas index is
 * the discovery source; a few folder names on the live mirror have drifted
 * since the index was generated (e.g. Genesis lives under
 * "SEGA/Mega Drive - Genesis"), so these paths are the verified live ones.
 *
 * This file is intentionally free of browser/DOM or asset imports so it can be
 * bundled into the Vercel Function as-is.
 */

export type EmulatorSystem = 'snes' | 'gba' | 'segaMD';

export interface RomSource {
  slug: string;
  title: string;
  system: EmulatorSystem;
  /** Verified live path of the 7z archive on the upstream mirror. */
  path: string;
  /** Size of the 7z archive in bytes (what the serverless relay returns). */
  archiveBytes: number;
  /** Size of the extracted ROM in bytes. */
  romBytes: number;
  /** CRC32 of the extracted ROM (upper-case hex). */
  crc32: string;
  /** File name inside the archive. */
  romFile: string;
}

export const ROM_SOURCES: Record<string, RomSource> = {
  'chrono-trigger': {
    slug: 'chrono-trigger',
    title: 'Chrono Trigger',
    system: 'snes',
    path: '/Nintendo/Super Famicom/Chrono Trigger (USA).7z',
    archiveBytes: 2_858_709,
    romBytes: 4_194_304,
    crc32: '2D206BF7',
    romFile: 'Chrono Trigger (USA).sfc',
  },
  earthbound: {
    slug: 'earthbound',
    title: 'EarthBound',
    system: 'snes',
    path: '/Nintendo/Super Famicom/EarthBound (USA).7z',
    archiveBytes: 1_802_291,
    romBytes: 3_145_728,
    crc32: 'DC9BB451',
    romFile: 'EarthBound (USA).sfc',
  },
  'final-fantasy-vi': {
    slug: 'final-fantasy-vi',
    title: 'Final Fantasy VI',
    system: 'snes',
    path: '/Nintendo/Super Famicom/Final Fantasy III (USA).7z',
    archiveBytes: 2_055_931,
    romBytes: 3_145_728,
    crc32: 'A27F1C7A',
    romFile: 'Final Fantasy III (USA).sfc',
  },
  'secret-of-mana': {
    slug: 'secret-of-mana',
    title: 'Secret of Mana',
    system: 'snes',
    path: '/Nintendo/Super Famicom/Secret of Mana (USA).7z',
    archiveBytes: 1_222_824,
    romBytes: 2_097_152,
    crc32: 'D0176B24',
    romFile: 'Secret of Mana (USA).sfc',
  },
  'phantasy-star-iv': {
    slug: 'phantasy-star-iv',
    title: 'Phantasy Star IV',
    system: 'segaMD',
    path: '/SEGA/Mega Drive - Genesis/Phantasy Star IV (USA).7z',
    archiveBytes: 2_226_976,
    romBytes: 3_145_728,
    crc32: 'FE236442',
    romFile: 'Phantasy Star IV (USA).md',
  },
  'shining-force-ii': {
    slug: 'shining-force-ii',
    title: 'Shining Force II',
    system: 'segaMD',
    path: '/SEGA/Mega Drive - Genesis/Shining Force II (USA).7z',
    archiveBytes: 1_415_923,
    romBytes: 2_097_152,
    crc32: '4815E075',
    romFile: 'Shining Force II (USA).md',
  },
  'beyond-oasis': {
    slug: 'beyond-oasis',
    title: 'Beyond Oasis',
    system: 'segaMD',
    path: '/SEGA/Mega Drive - Genesis/Beyond Oasis (USA).7z',
    archiveBytes: 1_593_587,
    romBytes: 3_145_728,
    crc32: 'C4728225',
    romFile: 'Beyond Oasis (USA).md',
  },
  'final-fantasy-iv-advance': {
    slug: 'final-fantasy-iv-advance',
    title: 'Final Fantasy IV Advance',
    system: 'gba',
    path: '/Nintendo/Game Boy Advance/Final Fantasy IV Advance (USA).7z',
    archiveBytes: 3_973_859,
    romBytes: 8_388_608,
    crc32: 'FEEEBDE4',
    romFile: 'Final Fantasy IV Advance (USA).gba',
  },
  'breath-of-fire': {
    slug: 'breath-of-fire',
    title: 'Breath of Fire',
    system: 'gba',
    path: '/Nintendo/Game Boy Advance/Breath of Fire (USA).7z',
    archiveBytes: 1_496_540,
    romBytes: 4_194_304,
    crc32: 'F06422A8',
    romFile: 'Breath of Fire (USA).gba',
  },
  'lufia-ruins-of-lore': {
    slug: 'lufia-ruins-of-lore',
    title: 'Lufia: The Ruins of Lore',
    system: 'gba',
    path: '/Nintendo/Game Boy Advance/Lufia - The Ruins of Lore (USA).7z',
    archiveBytes: 4_145_828,
    romBytes: 8_388_608,
    crc32: 'DE5FFCBC',
    romFile: 'Lufia - The Ruins of Lore (USA).gba',
  },
};

/** Look up an allow-listed ROM source by slug (prototype-safe). */
export function getRomSource(slug: string): RomSource | undefined {
  return Object.prototype.hasOwnProperty.call(ROM_SOURCES, slug) ? ROM_SOURCES[slug] : undefined;
}

/** Build the direct archive URL on the upstream mirror from a catalogue path. */
export function upstreamArchiveUrl(path: string): string {
  const segments = path.replace(/^\/+/, '').split('/');
  return `https://lolroms.com/${segments.map(encodeURIComponent).join('/')}`;
}
