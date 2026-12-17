export type ArtSource = 'wikimedia';
export type ArtSourcePreference = ArtSource | 'auto';

export interface GameArtResult {
  url: string;
  source: ArtSource;
  fromCache: boolean;
  title?: string;
}

/** Either a game-like object or a bare title (with core as the second arg). */
export interface ArtGameRef {
  title: string;
  /** Platform slug used to narrow the Wikipedia search, e.g. "snes", "psx". */
  core: string;
  /** Stored art reference such as "wikimedia:Chrono Trigger". */
  image?: string;
  /** Optional explicit Wikipedia article title when it differs from the game title. */
  wikiTitle?: string;
}

export interface GameLike {
  title: string;
  console?: string;
  core?: string;
  image?: string;
  wikiTitle?: string;
}
