import { useEffect, useState, type SyntheticEvent } from 'react';
import { CONSOLE_MAP, RARITY_DOT, RARITY_LABEL, type Game } from '../data';
import { GameCoverImage } from './GameCoverImage';
import { Icon } from './Icons';

/** Average brightness above which dark text reads better on the cover. */
const LIGHT_ART_THRESHOLD = 130;

/** Measure the artwork band behind the hero title to pick readable text. */
function isLightArtwork(image: HTMLImageElement): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;

    // Match object-fit: cover so we sample the region actually on screen.
    const nw = image.naturalWidth;
    const nh = image.naturalHeight;
    const fw = image.clientWidth || nw;
    const fh = image.clientHeight || nh;
    const scale = Math.max(fw / nw, fh / nh);
    const sw = fw / scale;
    const sh = fh / scale;
    ctx.drawImage(image, (nw - sw) / 2, (nh - sh) / 2, sw, sh, 0, 0, 24, 24);

    // The title sits in the middle band of the backdrop, not at its edges.
    const top = 6;
    const bottom = 16;
    const { data } = ctx.getImageData(0, top, 24, bottom - top);
    let sum = 0;
    let weight = 0;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3] / 255;
      sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) * alpha;
      weight += alpha;
    }
    return weight > 0 && sum / weight > LIGHT_ART_THRESHOLD;
  } catch {
    // Tainted canvas or a blocked CORS response: assume dark artwork.
    return false;
  }
}

function InspectorBody({
  game,
  shelved,
  onToggleShelf,
  onLaunch,
  onBackMobile,
}: {
  game: Game;
  shelved: boolean;
  onToggleShelf: (g: Game) => void;
  onLaunch: (g: Game) => void;
  onBackMobile?: () => void;
}) {
  const sys = CONSOLE_MAP[game.console];
  const sheet = Boolean(onBackMobile);
  const tierColor = RARITY_DOT[game.rarity];
  const [lightArt, setLightArt] = useState(false);

  useEffect(() => {
    setLightArt(false);
  }, [game.id]);

  const heroInk = lightArt ? '#0b0c10' : '#f2f3f5';
  const heroInk2 = lightArt ? 'rgba(11, 12, 16, 0.72)' : '#9298a6';
  const heroInk3 = lightArt ? 'rgba(11, 12, 16, 0.62)' : '#5b6170';
  const heroShadow = lightArt
    ? '0 1px 12px rgba(255, 255, 255, 0.6)'
    : '0 2px 18px rgba(0, 0, 0, 0.9)';

  const onArtLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    setLightArt(isLightArtwork(event.currentTarget));
  };

  const specs: [string, string, boolean?][] = [
    ['Platform', sys.name],
    ['Genre', game.genre],
    ['Region', game.region],
    ['Core', game.core, true],
    ['Image', `${game.romFile} · ${game.size}`, true],
    ['CRC32', `${game.crc32} · ${game.redumps} dumps`, true],
  ];

  return (
    <div key={game.id} className="relative flex h-full flex-col overflow-hidden bg-rail">
      {/* The cover becomes a soft backdrop that fades into the rail. There is
          no second framed cover here: the title sits directly on the art. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[300px]">
        <GameCoverImage
          game={game}
          crossOrigin="anonymous"
          onLoad={onArtLoad}
          className="h-full w-full scale-[1.06] object-cover blur-[2px] saturate-[0.85]"
          style={{
            opacity: 0.85,
            maskImage: 'linear-gradient(to bottom, #000 0%, #000 58%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 58%, transparent 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-rail/20 to-rail" />
      </div>

      {/* Adaptive scrim keeps the hero text readable on both light and dark art */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[230px] transition-all duration-500"
        style={{
          background: lightArt
            ? 'linear-gradient(to bottom, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.5) 55%, rgba(10,11,14,0) 100%)'
            : 'linear-gradient(to bottom, rgba(10,11,14,0.05) 0%, rgba(10,11,14,0.6) 55%, rgba(10,11,14,0) 100%)',
        }}
      />

      {onBackMobile && (
        <div className="relative z-10 flex h-[52px] shrink-0 items-center justify-between border-b border-hairline px-4">
          <button
            type="button"
            onClick={onBackMobile}
            className="-ml-1.5 flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink"
          >
            <Icon name="chevron-left" size={16} />
            Back
          </button>
          <span className="text-[11.5px] font-medium" style={{ color: tierColor }}>
            {RARITY_LABEL[game.rarity]}
          </span>
        </div>
      )}

      {/* Rail never scrolls - the full record is compressed to fit; the mobile sheet may scroll */}
      <div
        className={`anim-fade relative z-10 flex min-h-0 flex-1 flex-col px-5 pb-4 pt-4 ${
          sheet ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'
        }`}
      >
        {/* Title over the faded artwork */}
        <div className="relative flex h-[196px] shrink-0 flex-col justify-end pb-3 text-left">
          <div className="tnum inline-flex items-center gap-1.5 text-[10.5px] font-medium" style={{ color: heroInk3, textShadow: heroShadow }}>
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: tierColor, boxShadow: `0 0 7px ${tierColor}88` }}
            />
            <span style={{ color: tierColor }}>{RARITY_LABEL[game.rarity]}</span>
            <span>·</span>
            <span>{sys.maker}</span>
            <span>·</span>
            <span>{sys.short}</span>
            <span>·</span>
            <span>{game.year}</span>
          </div>
          <h2
            className="mt-1 font-display text-[30px] font-medium leading-[1.05] tracking-[-0.02em]"
            style={{ color: heroInk, textShadow: heroShadow }}
          >
            {game.title}
          </h2>
          <p className="mt-1 text-[11.5px]" style={{ color: heroInk2, textShadow: heroShadow }}>
            {game.dev}
          </p>
        </div>

        {/* Single focused action row - Launch + single-state Shelf toggle */}
        <div className="mt-3 flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onLaunch(game)}
            className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-brass px-4 text-[13px] font-semibold text-[#181207] transition-colors hover:bg-brass-soft active:scale-[0.99]"
          >
            <Icon name="play" size={12} stroke={1.5} />
            Launch
          </button>
          <button
            type="button"
            onClick={() => onToggleShelf(game)}
            aria-pressed={shelved}
            title={shelved ? 'Remove from shelf (S)' : 'Save to shelf (S)'}
            className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[12.5px] font-medium transition-colors ${
              shelved
                ? 'border-brass/40 bg-brass/[0.1] text-brass-soft hover:bg-brass/[0.15]'
                : 'border-hairline-strong text-ink-2 hover:bg-white/[0.05] hover:text-ink'
            }`}
          >
            <Icon name={shelved ? 'bookmark-filled' : 'bookmark'} size={13} />
            <span>{shelved ? 'Shelved' : 'Shelf'}</span>
          </button>
        </div>

        {/* Overview prose - clamped so the rail never overflows */}
        <p className="mt-3 line-clamp-4 text-[12px] leading-[1.58] text-ink-2">{game.desc}</p>

        {/* Quiet preservation note */}
        <div className="mt-3 border-l border-brass/45 pl-3">
          <div className="text-[10px] font-medium tracking-[0.06em] text-brass uppercase">
            Preservation note
          </div>
          <p className="mt-0.5 line-clamp-3 text-[11.5px] leading-[1.55] text-ink-2/90">{game.whyRare}</p>
        </div>

        {/* Clean hairline specification table */}
        <dl className="mt-3 shrink-0 border-t border-hairline text-[11.5px]">
          <div className="flex items-center justify-between gap-4 border-b border-hairline py-[6px]">
            <dt className="text-ink-3">Integrity</dt>
            <dd className="flex items-center gap-2.5">
              <span className="h-[3px] w-14 overflow-hidden rounded-full bg-white/[0.08]">
                <span
                  className="block h-full rounded-full bg-verified"
                  style={{ width: `${game.integrity}%` }}
                />
              </span>
              <span className="tnum font-medium text-ink">{game.integrity}%</span>
            </dd>
          </div>
          {specs.map(([label, value, mono]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-4 border-b border-hairline py-[6px] last:border-b-0"
            >
              <dt className="shrink-0 text-ink-3">{label}</dt>
              <dd
                className={`tnum min-w-0 truncate text-right text-ink-2 ${
                  mono ? 'font-mono text-[10.5px]' : 'font-medium text-ink/90'
                }`}
                title={value}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export function Inspector({
  game,
  shelved,
  onToggleShelf,
  onLaunch,
  mobileOpen,
  onCloseMobile,
}: {
  game: Game | null;
  shelved: boolean;
  onToggleShelf: (g: Game) => void;
  onLaunch: (g: Game) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  return (
    <>
      {/* Desktop persistent inspector - fixed rail, never scrolls */}
      <aside
        aria-label="Game details"
        className="hidden h-full w-[330px] shrink-0 border-l border-hairline lg:block xl:w-[352px]"
      >
        {game ? (
          <InspectorBody
            game={game}
            shelved={shelved}
            onToggleShelf={onToggleShelf}
            onLaunch={onLaunch}
          />
        ) : (
          <div className="grid h-full place-items-center bg-rail px-8 text-center">
            <p className="text-[12.5px] text-ink-3">Select a game to inspect its archive record.</p>
          </div>
        )}
      </aside>

      {/* Mobile / compact-tablet full sheet */}
      {mobileOpen && game && (
        <div
          className="anim-sheet fixed inset-0 z-40 bg-rail lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={game.title}
        >
          <InspectorBody
            game={game}
            shelved={shelved}
            onToggleShelf={onToggleShelf}
            onLaunch={onLaunch}
            onBackMobile={onCloseMobile}
          />
        </div>
      )}
    </>
  );
}
