import {
  useEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type SyntheticEvent,
} from 'react';
import type { Game } from '../data';
import { fetchGameArt, getCachedGameArt } from '../services/gameArt';
import { HARDCODED_DEFAULT } from '../services/imageCache';

type GameCoverImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  game: Game;
  /**
   * Fill the card frame edge to edge. The artwork uses `object-fit: cover`, so
   * it zooms/crops instead of leaving empty bands when the source aspect ratio
   * differs from the frame. A blurred copy sits behind it as a safety net.
   */
  backdrop?: boolean;
};

/** 1×1 transparent GIF shown while the Wikipedia cover is being fetched. */
const EMPTY_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * Resolves a game's cover from the Wikipedia/Wikimedia API and caches it in
 * localStorage. There is no bundled or generated artwork in this project: the
 * first paint after a cache hit is instant, and otherwise a cover is fetched
 * once from the article's lead image (box art).
 */
export function GameCoverImage({
  game,
  alt,
  onError,
  className,
  style,
  backdrop = false,
  ...imgProps
}: GameCoverImageProps) {
  const initialCached = getCachedGameArt(game);
  const [src, setSrc] = useState(initialCached ?? EMPTY_PIXEL);
  const [loading, setLoading] = useState(!initialCached);
  const triedFallback = useRef(false);

  useEffect(() => {
    let cancelled = false;
    triedFallback.current = false;

    const cached = getCachedGameArt(game);
    if (cached) {
      setSrc(cached);
      setLoading(false);
      return;
    }

    setSrc(EMPTY_PIXEL);
    setLoading(true);

    fetchGameArt(game)
      .then((result) => {
        if (cancelled) return;
        setSrc(result.url || HARDCODED_DEFAULT);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSrc(HARDCODED_DEFAULT);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // The catalogue is static; title/console uniquely identify a cover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.title, game.console]);

  const handleError = (event: SyntheticEvent<HTMLImageElement, Event>) => {
    if (triedFallback.current) {
      onError?.(event);
      return;
    }
    triedFallback.current = true;
    setSrc(HARDCODED_DEFAULT);
    setLoading(false);
  };

  if (backdrop) {
    const hasArt = !loading && src !== EMPTY_PIXEL && src !== HARDCODED_DEFAULT;
    return (
      <span
        className={`relative block overflow-hidden ${className ?? ''}`}
        style={{ ...style, opacity: loading ? 0 : (style?.opacity ?? 1) }}
      >
        {hasArt && (
          <>
            <img
              src={src}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl saturate-125"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[#08090c]/30"
            />
          </>
        )}
        <img
          {...imgProps}
          src={src}
          alt={alt ?? game.title}
          data-wiki-art={loading ? 'loading' : 'ready'}
          onError={handleError}
          className="relative z-10 h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <img
      {...imgProps}
      src={src}
      alt={alt ?? game.title}
      style={{ ...style, opacity: loading ? 0 : (style?.opacity ?? 1) }}
      data-wiki-art={loading ? 'loading' : 'ready'}
      onError={handleError}
      className={className}
    />
  );
}

export default GameCoverImage;
