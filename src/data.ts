import { ROM_SOURCES, type EmulatorSystem } from './romCatalog';

export type ConsoleId = 'NES' | 'SNES' | 'GBA' | 'GEN' | 'SAT' | 'DC' | 'PSX';
export type PlayableConsoleId = Exclude<ConsoleId, 'NES'>;
export type Maker = 'Nintendo' | 'Sega' | 'Sony';
export type Rarity = 'Rare' | 'Epic' | 'Legendary' | 'Grail';
export type Genre = 'Turn-Based' | 'Action RPG' | 'Tactical RPG';

export interface Game {
  /** Also the ROM relay slug: `/api/rom?slug=<id>`. */
  id: string;
  title: string;
  /** Wikipedia article used for cover-art lookup when it differs from `title`. */
  wikiTitle?: string;
  console: PlayableConsoleId;
  year: number;
  dev: string;
  genre: Genre;
  rarity: Rarity;
  crop: string;
  accent: string;
  desc: string;
  whyRare: string;
  integrity: number;
  redumps: number;
  romFile: string;
  format: string;
  crc32: string;
  size: string;
  core: string;
  region: string;
  tags: string[];
}

export interface ConsoleInfo {
  id: ConsoleId;
  name: string;
  short: string;
  maker: Maker;
  year: number;
  bits: string;
  media: string;
  sound: string;
  core: string;
  completion: number;
  blurb: string;
}

export interface Milestone {
  year: number;
  title: string;
  consoleId: ConsoleId;
  gameId?: string;
  era: string;
  text: string;
}

/** EmulatorJS system slugs (EJS_core) for the systems we actually host. */
export const EJS_SYSTEM_BY_CONSOLE: Partial<Record<PlayableConsoleId, EmulatorSystem>> = {
  SNES: 'snes',
  GBA: 'gba',
  GEN: 'segaMD',
};

/** Display name of the EmulatorJS core each system boots. */
export const EJS_CORE_LABEL: Record<EmulatorSystem, string> = {
  snes: 'Snes9x',
  gba: 'mGBA 0.10',
  segaMD: 'Genesis Plus GX',
};

/** URL the browser hands to EmulatorJS (same-origin serverless ROM relay). */
export function romRelayUrl(slug: string, download = false): string {
  return `/api/rom?slug=${encodeURIComponent(slug)}${download ? '&download=1' : ''}`;
}

export const MAKERS: Maker[] = ['Nintendo', 'Sega'];

export const RARITY_ORDER: Record<Rarity, number> = {
  Grail: 3,
  Legendary: 2,
  Epic: 1,
  Rare: 0,
};

/** Catalog rank vocabulary - discovery tiers, never valuations. */
export const RARITY_LABEL: Record<Rarity, string> = {
  Grail: 'Holy Grail',
  Legendary: 'Legendary',
  Epic: 'Rare',
  Rare: 'Common',
};

export const RARITY_DOT: Record<Rarity, string> = {
  Grail: '#e07a6d',
  Legendary: '#dfb264',
  Epic: '#7cc4ff',
  Rare: '#7a8194',
};

const SNES_INFO: ConsoleInfo = {
  id: 'SNES',
  name: 'Super Nintendo',
  short: 'SNES',
  maker: 'Nintendo',
  year: 1991,
  bits: '16-bit',
  media: 'Cartridge',
  sound: 'Sony SPC700',
  core: 'Snes9x',
  completion: 98.6,
  blurb: 'Mode 7 skies, warm sampled scores, and the densest golden age the genre has ever seen.',
};

const GBA_INFO: ConsoleInfo = {
  id: 'GBA',
  name: 'Game Boy Advance',
  short: 'GBA',
  maker: 'Nintendo',
  year: 2001,
  bits: '32-bit',
  media: 'Cartridge',
  sound: 'Dual Direct DAC',
  core: 'mGBA 0.10',
  completion: 97.1,
  blurb: 'The pocket sanctuary where 16-bit sprite craft endured well into the next millennium.',
};

const GEN_INFO: ConsoleInfo = {
  id: 'GEN',
  name: 'Mega Drive',
  short: 'Mega Drive',
  maker: 'Sega',
  year: 1989,
  bits: '16-bit',
  media: 'Cartridge',
  sound: 'Yamaha YM2612',
  core: 'Genesis Plus GX',
  completion: 97.8,
  blurb: 'Crisp FM synthesis and Sega’s boldest sci-fi role-playing ambition outside Kyoto.',
};

/** Systems that currently have playable titles in the archive. */
export const CONSOLES: ConsoleInfo[] = [SNES_INFO, GBA_INFO, GEN_INFO];

export const CONSOLE_MAP: Record<ConsoleId, ConsoleInfo> = {
  NES: {
    id: 'NES',
    name: 'Famicom / NES',
    short: 'NES',
    maker: 'Nintendo',
    year: 1985,
    bits: '8-bit',
    media: 'Cartridge',
    sound: 'Ricoh 2A03',
    core: 'Mesen 2',
    completion: 99.2,
    blurb: 'Where Dragon Quest and Final Fantasy first turned computer dungeons into living-room myth.',
  },
  SNES: SNES_INFO,
  GBA: GBA_INFO,
  GEN: GEN_INFO,
  SAT: {
    id: 'SAT',
    name: 'Sega Saturn',
    short: 'Saturn',
    maker: 'Sega',
    year: 1995,
    bits: '32-bit',
    media: 'CD-ROM',
    sound: 'SCSP DSP',
    core: 'Mednafen Saturn',
    completion: 91.4,
    blurb: 'Small Western print runs and luminous 2D/3D experiments - the most prized shelf in preservation.',
  },
  DC: {
    id: 'DC',
    name: 'Dreamcast',
    short: 'Dreamcast',
    maker: 'Sega',
    year: 1999,
    bits: '128-bit',
    media: 'GD-ROM',
    sound: 'Yamaha AICA',
    core: 'Flycast 2.3',
    completion: 89.7,
    blurb: 'Sega’s earnest farewell machine - proprietary optical discs that demand careful archival reads.',
  },
  PSX: {
    id: 'PSX',
    name: 'PlayStation',
    short: 'PSX',
    maker: 'Sony',
    year: 1995,
    bits: '32-bit',
    media: 'CD-ROM',
    sound: 'SPU 24-ch ADPCM',
    core: 'DuckStation 0.1',
    completion: 96.2,
    blurb: 'Multi-disc epics, hand-painted backdrops, and the moment Japanese RPGs crossed every border.',
  },
};

/**
 * Ten real JRPGs, each backed by a verified ROM from the atlas index.
 * `id`, `crc32`, `romFile` and ROM size mirror `ROM_SOURCES` in
 * `src/romCatalog.ts` - every title below is playable in the browser through
 * `/api/rom?slug=<id>` and EmulatorJS.
 */
export const GAMES: Game[] = [
  {
    id: 'chrono-trigger',
    title: 'Chrono Trigger',
    console: 'SNES',
    year: 1995,
    dev: 'Square',
    genre: 'Turn-Based',
    rarity: 'Legendary',
    crop: '50% 26%',
    accent: '#4db8c4',
    desc: 'Horii, Sakaguchi, and Toriyama built a clockwork time-travel fable without random encounters or excess weight. Thirteen endings reward curiosity across sixty-five million years.',
    whyRare: 'The cornerstone cartridge of the 16-bit era; original box maps and posters account for most of its surviving scarcity.',
    integrity: 100,
    redumps: 11,
    romFile: 'Chrono Trigger (USA).sfc',
    format: '.sfc',
    crc32: '2D206BF7',
    size: '4.0 MB',
    core: 'Snes9x',
    region: 'NA · JP',
    tags: ['Time Travel', 'Zero Random Battles', 'Dream Team'],
  },
  {
    id: 'earthbound',
    title: 'EarthBound',
    console: 'SNES',
    year: 1995,
    dev: 'HAL Laboratory',
    genre: 'Turn-Based',
    rarity: 'Grail',
    crop: '50% 45%',
    accent: '#e08b4f',
    desc: 'A wry, deeply tender Americana RPG in which four psychic kids leave quiet suburbs to confront an abstract cosmic threat. Its warmth, humor, and oddball pacing feel singular thirty years later.',
    whyRare: 'A quiet 1995 launch followed by decades of word of mouth turned this oddball Americana epic into the archive’s most requested shelf piece.',
    integrity: 99,
    redumps: 6,
    romFile: 'EarthBound (USA).sfc',
    format: '.sfc',
    crc32: 'DC9BB451',
    size: '3.0 MB',
    core: 'Snes9x',
    region: 'NA · JP',
    tags: ['Modern Day', 'Cult Classic', 'Satire'],
  },
  {
    id: 'final-fantasy-vi',
    title: 'Final Fantasy VI',
    console: 'SNES',
    year: 1994,
    dev: 'Square',
    genre: 'Turn-Based',
    rarity: 'Legendary',
    crop: '50% 28%',
    accent: '#7a8ec7',
    desc: 'Fourteen protagonists share the stage in an operatic tale of iron, memory, and ruin - bold enough to shatter its own world map halfway through and ask how everyone carries on.',
    whyRare: 'First-print North American cartridges with intact SRAM boards and manuals continue to tighten across collector archives.',
    integrity: 100,
    redumps: 9,
    romFile: 'Final Fantasy III (USA).sfc',
    format: '.sfc',
    crc32: 'A27F1C7A',
    size: '3.0 MB',
    core: 'Snes9x',
    region: 'NA · JP',
    tags: ['Ensemble Cast', 'Magitek', 'Opera'],
  },
  {
    id: 'secret-of-mana',
    title: 'Secret of Mana',
    console: 'SNES',
    year: 1993,
    dev: 'Square',
    genre: 'Action RPG',
    rarity: 'Epic',
    crop: '50% 34%',
    accent: '#6bbf8a',
    desc: 'Square’s sun-dappled action RPG unfolds beneath the Mana Tree, where three companions share one seamless world in real time, charging weapon strikes and pausing for ring-menu magic. Cooperative play and a soaring Kikuta score make it the SNES’s warmest adventure.',
    whyRare: 'A 1993 cartridge whose save batteries are now three decades old; complete boxes with the world map and manual are increasingly scarce.',
    integrity: 97,
    redumps: 6,
    romFile: 'Secret of Mana (USA).sfc',
    format: '.sfc',
    crc32: 'D0176B24',
    size: '2.0 MB',
    core: 'Snes9x',
    region: 'NA · EU · JP',
    tags: ['Action RPG', 'Co-op', 'Mana Tree'],
  },
  {
    id: 'phantasy-star-iv',
    title: 'Phantasy Star IV',
    console: 'GEN',
    year: 1993,
    dev: 'Sega',
    genre: 'Turn-Based',
    rarity: 'Legendary',
    crop: '50% 42%',
    accent: '#6898c9',
    desc: 'The luminous curtain call of the Algol star system - told through crisp manga-panel frames, programmable macro combos, and thunderous Yamaha FM synth tracks.',
    whyRare: 'Arriving late in the Genesis lifecycle in a premium cardboard box, its modest print run makes clean surviving cartridges increasingly scarce.',
    integrity: 99,
    redumps: 7,
    romFile: 'Phantasy Star IV (USA).md',
    format: '.md',
    crc32: 'FE236442',
    size: '3.0 MB',
    core: 'Genesis Plus GX',
    region: 'NA · EU · JP',
    tags: ['Sci-Fi', 'Manga Cutscenes', 'Algol Saga'],
  },
  {
    id: 'shining-force-ii',
    title: 'Shining Force II',
    console: 'GEN',
    year: 1993,
    dev: 'Camelot',
    genre: 'Tactical RPG',
    rarity: 'Epic',
    crop: '50% 30%',
    accent: '#d9a15b',
    desc: 'Camelot’s tactical RPG classic follows a quiet centaur who becomes a reluctant leader, assembling a sprawling army of centaurs, birdmen, mages and phoenixes across grid-based battlefields. Between fights, hidden characters and branching promotions reward slow, careful play.',
    whyRare: 'A 1993 Mega Drive cartridge whose save battery and cardboard box rarely survive together; complete copies are steadily climbing.',
    integrity: 98,
    redumps: 5,
    romFile: 'Shining Force II (USA).md',
    format: '.md',
    crc32: '4815E075',
    size: '2.0 MB',
    core: 'Genesis Plus GX',
    region: 'NA · EU · JP',
    tags: ['Tactics', 'Party Building', 'Camelot'],
  },
  {
    id: 'beyond-oasis',
    title: 'Beyond Oasis',
    console: 'GEN',
    year: 1994,
    dev: 'Ancient',
    genre: 'Action RPG',
    rarity: 'Rare',
    crop: '50% 40%',
    accent: '#58b0a6',
    desc: 'Yuzo Koshiro’s soaring score and Ancient’s fluid sprite animation power this real-time action RPG. Summoning four elemental spirits - fire, water, earth and air - to solve environmental puzzles and chain combos remains a Mega Drive high point.',
    whyRare: 'Released in 1994 as one of the Mega Drive’s last major first-party titles, its late print run keeps boxed copies elusive.',
    integrity: 95,
    redumps: 4,
    romFile: 'Beyond Oasis (USA).md',
    format: '.md',
    crc32: 'C4728225',
    size: '3.0 MB',
    core: 'Genesis Plus GX',
    region: 'NA · EU · JP',
    tags: ['Action RPG', 'Elemental Spirits', 'Koshiro'],
  },
  {
    id: 'final-fantasy-iv-advance',
    title: 'Final Fantasy IV Advance',
    wikiTitle: 'Final Fantasy IV',
    console: 'GBA',
    year: 2005,
    dev: 'Square Enix · Tose',
    genre: 'Turn-Based',
    rarity: 'Epic',
    crop: '50% 32%',
    accent: '#c78fe0',
    desc: 'The first portable restoration of Cecil’s fall from Dark Knight to Paladin, adding a revised translation, an expanded endgame dungeon, and the ability to swap in party members from the wider cast. A tidy handheld way to experience one of the series’ defining character arcs.',
    whyRare: 'A late-life GBA release; loose carts are common, but complete-in-box copies with the fold-out map are not.',
    integrity: 96,
    redumps: 5,
    romFile: 'Final Fantasy IV Advance (USA).gba',
    format: '.gba',
    crc32: 'FEEEBDE4',
    size: '8.0 MB',
    core: 'mGBA 0.10',
    region: 'NA · EU · JP',
    tags: ['Handheld', 'Active Time Battle', 'Endgame Dungeon'],
  },
  {
    id: 'breath-of-fire',
    title: 'Breath of Fire',
    wikiTitle: 'Breath of Fire (video game)',
    console: 'GBA',
    year: 2001,
    dev: 'Capcom',
    genre: 'Turn-Based',
    rarity: 'Rare',
    crop: '50% 36%',
    accent: '#d97a5b',
    desc: 'Capcom’s first dragon-clan RPG, rebuilt for the GBA with a cleaner script and a new fishing mini-game. Ryu’s journey across a dying world pairs traditional turn-based battles with the ability to transform into dragons at a steep HP cost.',
    whyRare: 'An early GBA port with a small print run; boxed copies with the manual intact are harder to find than the cartridge.',
    integrity: 94,
    redumps: 4,
    romFile: 'Breath of Fire (USA).gba',
    format: '.gba',
    crc32: 'F06422A8',
    size: '4.0 MB',
    core: 'mGBA 0.10',
    region: 'NA · EU · JP',
    tags: ['Handheld', 'Dragon Clan', 'Capcom'],
  },
  {
    id: 'lufia-ruins-of-lore',
    title: 'Lufia: The Ruins of Lore',
    console: 'GBA',
    year: 2002,
    dev: 'Atelier Double · Taito',
    genre: 'Turn-Based',
    rarity: 'Rare',
    crop: '50% 34%',
    accent: '#8f9be0',
    desc: 'A side-story in Taito’s Lufia saga, following a monster-hunter-in-training through randomized Ancient Cave dungeons and a large roster of tameable creatures. It trades the series’ usual party for a compact team and a surprising amount of post-game depth.',
    whyRare: 'One of the GBA’s later RPG releases, arriving in 2002 with limited distribution outside Japan.',
    integrity: 93,
    redumps: 3,
    romFile: 'Lufia - The Ruins of Lore (USA).gba',
    format: '.gba',
    crc32: 'DE5FFCBC',
    size: '8.0 MB',
    core: 'mGBA 0.10',
    region: 'NA · JP',
    tags: ['Handheld', 'Dungeon Crawl', 'Monster Hunting'],
  },
];

// Fail fast at module load if the website catalogue and the server-side ROM
// catalogue ever drift apart (id, region/file, checksum and system mapping).
for (const game of GAMES) {
  const source = ROM_SOURCES[game.id];
  if (!source) throw new Error(`Missing ROM source for catalogue game: ${game.id}`);
  if (source.crc32 !== game.crc32) throw new Error(`CRC32 mismatch for ${game.id}`);
  if (source.romFile !== game.romFile) throw new Error(`ROM file mismatch for ${game.id}`);
  if (EJS_SYSTEM_BY_CONSOLE[game.console] !== source.system) {
    throw new Error(`Emulator system mismatch for ${game.id}`);
  }
}

export const TIMELINE: Milestone[] = [
  {
    year: 1986,
    title: 'Dragon Quest',
    consoleId: 'NES',
    era: '8-Bit Genesis',
    text: 'Yuji Horii distills tabletop dungeons through Akira Toriyama’s clear illustrations on the Famicom. The console JRPG finds its grammar.',
  },
  {
    year: 1987,
    title: 'Final Fantasy',
    consoleId: 'NES',
    era: '8-Bit Genesis',
    text: 'Built as Square’s final wager, a four-hero voyage across crossed bridges establishes the genre’s second enduring lineage.',
  },
  {
    year: 1993,
    title: 'Phantasy Star IV',
    consoleId: 'GEN',
    gameId: 'phantasy-star-iv',
    era: '16-Bit Mastery',
    text: 'Sega concludes its thousand-year space opera with manga-panel staging and combo macros on the Mega Drive.',
  },
  {
    year: 1994,
    title: 'Final Fantasy VI',
    consoleId: 'SNES',
    gameId: 'final-fantasy-vi',
    era: '16-Bit Mastery',
    text: 'Ensembles replace lone knights. Halfway through the journey, the villain succeeds - resetting what console storytelling dares attempt.',
  },
  {
    year: 1995,
    title: 'Chrono Trigger & EarthBound',
    consoleId: 'SNES',
    gameId: 'chrono-trigger',
    era: '16-Bit Mastery',
    text: 'A single calendar year delivers both the genre’s cleanest clockwork classic and its quietest, strangest future grail.',
  },
  {
    year: 2001,
    title: 'Breath of Fire',
    consoleId: 'GBA',
    gameId: 'breath-of-fire',
    era: 'Handheld Revival',
    text: 'Capcom’s dragon-clan debut is rebuilt for the Game Boy Advance, carrying 16-bit RPG craft into a new millennium on a cartridge you can hold in one hand.',
  },
  {
    year: 2005,
    title: 'Final Fantasy IV Advance',
    consoleId: 'GBA',
    gameId: 'final-fantasy-iv-advance',
    era: 'Handheld Revival',
    text: 'Square Enix returns to Cecil’s pilgrimage with new content and a cleaner translation, closing the GBA era with one of its most complete restorations.',
  },
];

export const FORMATS = ['.sfc', '.gba', '.md', '.srm'];
