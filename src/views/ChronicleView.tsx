import { useEffect, useState } from 'react';
import { CONSOLE_MAP, GAMES, TIMELINE, type Game } from '../data';
import { ConsoleArt } from '../components/ConsoleArt';
import { GameCoverImage } from '../components/GameCoverImage';
import { Icon } from '../components/Icons';

/** Locked-viewport horizontal chronicle - one curated moment at a time, zero scrolling wall. */
export function ChronicleView({
  onInspectGame,
  onOpenMenu,
}: {
  onInspectGame: (g: Game) => void;
  onOpenMenu: () => void;
}) {
  const [index, setIndex] = useState(4); // opens gently on 1995 - Chrono Trigger & EarthBound
  const total = TIMELINE.length;
  const current = TIMELINE[index];
  const consoleInfo = CONSOLE_MAP[current.consoleId];
  const linkedGame = current.gameId ? GAMES.find((g) => g.id === current.gameId) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIndex((i) => Math.min(total - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-stage">
      {/* Unified 52px header */}
      <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-hairline px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation"
            className="-ml-1.5 grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink md:hidden"
          >
            <Icon name="menu" size={16} />
          </button>
          <h1 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">Chronicle</h1>
          <span className="tnum text-[12px] text-ink-3">
            {TIMELINE[0].year} - {TIMELINE[total - 1].year}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            aria-label="Previous milestone"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink disabled:cursor-default disabled:opacity-30"
          >
            <Icon name="chevron-left" size={14} />
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
            disabled={index === total - 1}
            aria-label="Next milestone"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline text-ink-2 transition-colors hover:border-hairline-strong hover:text-ink disabled:cursor-default disabled:opacity-30"
          >
            <Icon name="chevron-right" size={14} />
          </button>
        </div>
      </header>

      {/* Gallery centerpiece */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-6 py-8 lg:px-14">
        {linkedGame && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.14] transition-all duration-700"
            style={{
              background: `radial-gradient(50% 60% at 34% 50%, ${linkedGame.accent}, transparent 75%)`,
            }}
          />
        )}

        <div
          key={`${current.year}-${current.title}`}
          className="anim-lift relative grid w-full max-w-[820px] items-center gap-8 sm:grid-cols-[260px_1fr] sm:gap-12"
        >
          {/* Visual artifact frame */}
          {linkedGame ? (
            <button
              type="button"
              onClick={() => onInspectGame(linkedGame)}
              className="group mx-auto w-[210px] cursor-pointer text-left sm:w-full"
            >
              <div className="aspect-[4/5] w-full overflow-hidden rounded-xl bg-elevated shadow-[0_32px_70px_-24px_rgba(0,0,0,0.92)] ring-1 ring-white/[0.1] transition-all duration-300 group-hover:ring-brass/60">
                <GameCoverImage
                  game={linkedGame}
                  backdrop
                  className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
            </button>
          ) : (
            <div className="mx-auto flex aspect-[4/5] w-[210px] flex-col items-center justify-center gap-4 rounded-xl border border-hairline bg-rail/60 px-6 text-center sm:w-full">
              <ConsoleArt id={current.consoleId} className="w-24 text-ink-2" />
              <div className="tnum font-mono text-[11px] text-ink-3">
                {consoleInfo.name} · {consoleInfo.year}
              </div>
            </div>
          )}

          {/* Editorial copy */}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11.5px] font-medium text-ink-3">
              <span className="text-brass">{current.era}</span>
              <span>·</span>
              <span>{consoleInfo.name}</span>
            </div>
            <div className="tnum mt-3 font-display text-[52px] font-normal leading-none tracking-[-0.03em] text-ink-3/65 sm:text-[64px]">
              {current.year}
            </div>
            <h2 className="mt-2 font-display text-[28px] font-medium leading-[1.12] tracking-[-0.015em] text-ink sm:text-[36px]">
              {current.title}
            </h2>
            <p className="mt-4 max-w-md text-[14.5px] leading-[1.75] text-ink-2">{current.text}</p>

            {linkedGame && (
              <button
                type="button"
                onClick={() => onInspectGame(linkedGame)}
                className="mt-7 inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-brass-soft transition-colors hover:text-brass"
              >
                <span>Open {linkedGame.title} in library</span>
                <Icon name="arrow-up-right" size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Horizontal year ruler anchored cleanly to the bottom */}
      <div className="shrink-0 border-t border-hairline bg-rail/55 px-4 py-4 lg:px-10">
        <div className="mx-auto flex max-w-[900px] items-center justify-between gap-1 overflow-x-auto">
          {TIMELINE.map((m, i) => {
            const active = i === index;
            return (
              <button
                key={`${m.year}-${m.title}`}
                type="button"
                onClick={() => setIndex(i)}
                aria-current={active ? 'step' : undefined}
                className="group flex min-w-[60px] flex-1 cursor-pointer flex-col items-center gap-2 rounded-lg py-1.5 transition-colors hover:bg-white/[0.03]"
              >
                <span
                  className={`h-2 w-px transition-all ${
                    active ? 'h-3 w-[2px] bg-brass' : 'bg-white/20 group-hover:bg-white/45'
                  }`}
                />
                <span
                  className={`tnum text-[12px] transition-colors ${
                    active ? 'font-medium text-ink' : 'text-ink-3 group-hover:text-ink-2'
                  }`}
                >
                  {m.year}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
