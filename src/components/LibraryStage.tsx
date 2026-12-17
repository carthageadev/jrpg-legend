import { useEffect, useMemo, useRef, useState } from 'react';
import { CONSOLE_MAP, RARITY_DOT, RARITY_LABEL, type ConsoleInfo, type Game } from '../data';
import { ConsoleArt } from './ConsoleArt';
import { GameCoverImage } from './GameCoverImage';
import { Icon } from './Icons';
import { SortSelect, type SortKey } from './SortSelect';

export type LayoutMode = 'grid' | 'list';

/** Caption block under each cover frame (two lines + top padding), fixed height. */
const CAPTION_H = 48;
/** Extra clip margin so focus rings/shadows are never cut by the viewport. */
const RING_PAD = 4;

interface GridLayout {
  cols: number;
  gapX: number;
  gapY: number;
  frameH: number;
  cardH: number;
  stride: number;
  /** Number of complete rows visible at once. */
  rows: number;
  totalRows: number;
  usedH: number;
}

/**
 * Pick a uniform card size so an integer number of whole rows fills the stage
 * exactly, top to bottom, with no blank band. The frame height is derived from
 * the available height, so rows snap cleanly one at a time.
 */
function computeGridLayout(W: number, H: number, count: number): GridLayout | null {
  if (!W || !H || count === 0) return null;
  const gapX = W >= 900 ? 20 : 16;
  const gapY = W >= 900 ? 28 : 24;
  let best: (GridLayout & { score: number }) | null = null;

  const maxCols = Math.min(8, Math.max(1, count));
  for (let cols = 2; cols <= maxCols; cols += 1) {
    const cardW = (W - gapX * (cols - 1)) / cols;
    if (cardW < 110 || cardW > 360) continue;
    const totalRows = Math.ceil(count / cols);

    for (let rows = 1; rows <= Math.min(totalRows, 6); rows += 1) {
      // All rows + gaps add up to exactly the stage height.
      const cardH = (H - (rows - 1) * gapY) / rows;
      const frameH = cardH - CAPTION_H;
      if (frameH < 70) continue;
      const stride = cardH + gapY;
      const usedH = rows * cardH + (rows - 1) * gapY;

      const ratio = cardW / frameH;
      let score = -frameH * 0.05;
      if (ratio < 0.55) score += (0.55 - ratio) * 800;
      if (ratio > 1.15) score += (ratio - 1.15) * 300;
      if (cardW < 140) score += (140 - cardW) * 2;
      if (cardW > 300) score += (cardW - 300) * 1.5;

      if (!best || score < best.score) {
        best = { cols, gapX, gapY, frameH, cardH, stride, rows, totalRows, usedH, score };
      }
    }
  }

  if (best) {
    const { score: _score, ...layout } = best;
    return layout;
  }

  // Narrow fallback: one column filling the stage.
  const cardH = H;
  return {
    cols: 1,
    gapX,
    gapY,
    frameH: Math.max(70, cardH - CAPTION_H),
    cardH,
    stride: cardH + gapY,
    rows: 1,
    totalRows: count,
    usedH: cardH,
  };
}

export function LibraryStage({
  title,
  consoleInfo,
  games,
  totalInArchive,
  selectedId,
  shelfIds,
  query,
  onQuery,
  sort,
  onSort,
  layout,
  onLayout,
  onSelectGame,
  onLaunchGame,
  onOpenMenu,
  onResetToAll,
  isScoped,
  searchInputRef,
}: {
  title: string;
  consoleInfo?: ConsoleInfo;
  games: Game[];
  totalInArchive: number;
  selectedId: string | null;
  shelfIds: Set<string>;
  query: string;
  onQuery: (q: string) => void;
  sort: SortKey;
  onSort: (s: SortKey) => void;
  layout: LayoutMode;
  onLayout: (m: LayoutMode) => void;
  onSelectGame: (g: Game, openSheetOnMobile?: boolean) => void;
  onLaunchGame: (g: Game) => void;
  onOpenMenu: () => void;
  onResetToAll: () => void;
  isScoped: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 0, h: 0 });
  const [pageRow, setPageRow] = useState(0);

  // Measure the stage's content box (the area available to the grid).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const gridLayout = useMemo(
    () => computeGridLayout(stageSize.w, stageSize.h, games.length),
    [stageSize.w, stageSize.h, games.length],
  );
  const maxRow = gridLayout ? Math.max(0, gridLayout.totalRows - gridLayout.rows) : 0;

  // Keep the page in range when the layout or result count changes.
  useEffect(() => {
    setPageRow((prev) => Math.min(prev, maxRow));
  }, [maxRow]);

  // Selected card drives the page: arrow-key navigation across rows turns the
  // page exactly one row at a time so the focused card is always fully visible.
  useEffect(() => {
    if (layout !== 'grid' || !gridLayout || !selectedId) return;
    const idx = games.findIndex((g) => g.id === selectedId);
    if (idx < 0) return;
    const targetRow = Math.floor(idx / gridLayout.cols);
    setPageRow((prev) => {
      const max = Math.max(0, gridLayout.totalRows - gridLayout.rows);
      let next = prev;
      if (targetRow < prev) next = targetRow;
      else if (targetRow >= prev + gridLayout.rows) next = targetRow - gridLayout.rows + 1;
      return Math.min(max, Math.max(0, next));
    });
  }, [selectedId, layout, gridLayout, games]);

  // Tactile one-row-per-gesture paging for wheel and touch. A gesture is locked
  // until it goes quiet, so trackpad inertia still moves exactly one row.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || layout !== 'grid' || maxRow <= 0) return;

    const step = (dir: 1 | -1) => {
      setPageRow((prev) => Math.min(maxRow, Math.max(0, prev + dir)));
    };

    let accum = 0;
    let locked = false;
    let unlockTimer: ReturnType<typeof setTimeout> | null = null;
    const arm = () => {
      if (unlockTimer) clearTimeout(unlockTimer);
      unlockTimer = setTimeout(() => {
        locked = false;
        accum = 0;
      }, 170);
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      e.preventDefault();
      arm();
      if (locked) return;
      accum += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      if (Math.abs(accum) < 16) return;
      step(accum > 0 ? 1 : -1);
      accum = 0;
      locked = true;
    };

    let touchY: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? null;
      accum = 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchY === null) return;
      const y = e.touches[0]?.clientY ?? touchY;
      const dy = touchY - y;
      if (Math.abs(dy) > 6) {
        if (e.cancelable) e.preventDefault();
        arm();
        if (locked) return;
        if (Math.abs(dy) >= 42) {
          step(dy > 0 ? 1 : -1);
          touchY = y;
          locked = true;
        }
      }
    };
    const onTouchEnd = () => {
      touchY = null;
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      if (unlockTimer) clearTimeout(unlockTimer);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [layout, maxRow]);

  useEffect(() => {
    if (mobileSearchOpen) mobileSearchRef.current?.focus();
  }, [mobileSearchOpen]);

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-stage">
      {/* Unified quiet 52px toolbar */}
      <header className="flex h-[52px] shrink-0 items-center gap-2.5 border-b border-hairline px-4 lg:px-6">
        {mobileSearchOpen ? (
          <div className="anim-fade flex w-full items-center gap-2 sm:hidden">
            <label className="flex h-8 flex-1 items-center gap-2 rounded-lg border border-hairline-strong bg-rail px-2.5">
              <Icon name="search" size={13} className="shrink-0 text-ink-3" />
              <input
                ref={mobileSearchRef}
                type="text"
                value={query}
                onChange={(e) => onQuery(e.target.value)}
                placeholder="Search games…"
                aria-label="Search games"
                className="w-full min-w-0 bg-transparent text-[13px] text-ink placeholder:text-ink-3 focus:outline-none focus-visible:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onQuery('')}
                  aria-label="Clear search"
                  className="shrink-0 cursor-pointer text-ink-3 hover:text-ink"
                >
                  <Icon name="x" size={12} />
                </button>
              )}
            </label>
            <button
              type="button"
              onClick={() => {
                onQuery('');
                setMobileSearchOpen(false);
              }}
              className="shrink-0 cursor-pointer px-1 text-[12.5px] font-medium text-ink-2 hover:text-ink"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open navigation"
              className="-ml-1.5 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink md:hidden"
            >
              <Icon name="menu" size={16} />
            </button>

            <div className="flex min-w-0 items-baseline gap-2">
              <h1 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</h1>
              <span className="tnum shrink-0 text-[12px] text-ink-3">{games.length}</span>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              {/* Mobile expandable search trigger so titles never truncate */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                aria-label="Search games"
                className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg border transition-colors sm:hidden ${
                  query
                    ? 'border-brass/40 bg-brass/[0.1] text-brass-soft'
                    : 'border-hairline text-ink-2 hover:border-hairline-strong hover:text-ink'
                }`}
              >
                <Icon name="search" size={13} />
              </button>

              {/* Desktop / tablet quiet inline search */}
              <label className="hidden h-8 w-44 items-center gap-2 rounded-lg border border-hairline bg-rail/60 px-2.5 transition-all focus-within:w-56 focus-within:border-hairline-strong focus-within:bg-rail sm:flex">
                <Icon name="search" size={13} className="shrink-0 text-ink-3" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => onQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search games"
                  className="w-full min-w-0 bg-transparent text-[12.5px] text-ink placeholder:text-ink-3 focus:outline-none focus-visible:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => onQuery('')}
                    aria-label="Clear search"
                    className="shrink-0 cursor-pointer text-ink-3 transition-colors hover:text-ink"
                  >
                    <Icon name="x" size={12} />
                  </button>
                ) : (
                  <span className="shrink-0 font-mono text-[10px] text-ink-3">/</span>
                )}
              </label>

              {/* Custom sort menu */}
              <SortSelect value={sort} onChange={onSort} />

              {/* Custom segmented Grid / List switcher */}
              <div
                role="group"
                aria-label="View layout"
                className="hidden h-8 items-center rounded-lg border border-hairline bg-rail/60 p-0.5 sm:flex"
              >
                {(['grid', 'list'] as const).map((mode) => {
                  const active = layout === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onLayout(mode)}
                      aria-label={mode === 'grid' ? 'Grid view' : 'List view'}
                      aria-pressed={active}
                      className={`grid h-full w-7 cursor-pointer place-items-center rounded-[6px] transition-colors ${
                        active ? 'bg-white/[0.11] text-ink' : 'text-ink-3 hover:text-ink-2'
                      }`}
                    >
                      <Icon name={mode} size={13} />
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </header>

      {/* Contextual single-row system bar - shown only when scoped to a console */}
      {consoleInfo && (
        <div className="anim-fade flex shrink-0 items-center justify-between gap-6 border-b border-hairline bg-rail/35 px-4 py-3 lg:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <ConsoleArt id={consoleInfo.id} className="w-11 shrink-0 text-ink-2" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-3">
                <span>{consoleInfo.maker}</span>
                <span>·</span>
                <span className="tnum">{consoleInfo.year}</span>
                <span>·</span>
                <span>{consoleInfo.bits}</span>
                <span>·</span>
                <span>{consoleInfo.media}</span>
                <span className="hidden xl:inline">·</span>
                <span className="hidden font-mono text-[11px] xl:inline">{consoleInfo.core}</span>
              </div>
              <p className="mt-0.5 truncate text-[12.5px] text-ink-2">{consoleInfo.blurb}</p>
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-3 sm:flex">
            <div className="text-right">
              <div className="tnum text-[12px] font-medium text-ink">{consoleInfo.completion}%</div>
              <div className="text-[10.5px] text-ink-3">Verified</div>
            </div>
            <div className="h-1 w-16 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-verified"
                style={{ width: `${consoleInfo.completion}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Main game stage - never shows a scrollbar. Grid mode keeps every card
          the same size and clips to whole rows only; wheel/touch snaps one row
          at a time, with no half cards peeking at the top or bottom. */}
      <div
        ref={stageRef}
        className="no-scrollbar relative min-h-0 flex-1 overflow-hidden px-5 py-6 lg:px-7"
      >
        {games.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-[14px] font-medium text-ink">
              {query.trim() ? `No matches for “${query.trim()}”` : 'Your shelf is empty'}
            </p>
            <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-ink-3">
              {query.trim()
                ? isScoped
                  ? `Nothing found in ${title}.`
                  : 'Try searching by title, developer, or year.'
                : 'Select any title and press S to keep it on your shelf.'}
            </p>
            <div className="mt-5 flex items-center gap-3">
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => onQuery('')}
                  className="cursor-pointer rounded-lg border border-hairline-strong px-3.5 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-white/[0.05]"
                >
                  Clear search
                </button>
              )}
              {isScoped && (
                <button
                  type="button"
                  onClick={onResetToAll}
                  className="cursor-pointer rounded-lg bg-white/[0.08] px-3.5 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-white/[0.13]"
                >
                  Browse all {totalInArchive}
                </button>
              )}
            </div>
          </div>
        ) : layout === 'grid' ? (
          gridLayout && (
            <div className="flex h-full w-full items-start">
              <div
                data-library-viewport
                className="flex-none overflow-hidden"
                style={{
                  width: `calc(100% + ${RING_PAD * 2}px)`,
                  height: gridLayout.usedH,
                  marginLeft: -RING_PAD,
                  marginRight: -RING_PAD,
                  paddingLeft: RING_PAD,
                  paddingRight: RING_PAD,
                }}
              >
                <div
                  data-library-track
                  style={{
                    transform: `translate3d(0, -${pageRow * gridLayout.stride}px, 0)`,
                    transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <div
                    data-library-grid
                    data-page-row={pageRow}
                    data-total-rows={gridLayout.totalRows}
                    className="grid"
                    style={{
                      gridTemplateColumns: `repeat(${gridLayout.cols}, minmax(0, 1fr))`,
                      columnGap: gridLayout.gapX,
                      rowGap: gridLayout.gapY,
                    }}
                  >
                    {games.map((game) => {
              const selected = game.id === selectedId;
              const shelved = shelfIds.has(game.id);
              const shortConsole = CONSOLE_MAP[game.console].short;
              const tierColor = RARITY_DOT[game.rarity];
              return (
                <button
                  key={game.id}
                  ref={(el) => {
                    if (el) itemRefs.current.set(game.id, el);
                    else itemRefs.current.delete(game.id);
                  }}
                  type="button"
                  onClick={() => onSelectGame(game, true)}
                  onDoubleClick={() => onLaunchGame(game)}
                  aria-pressed={selected}
                  className="group flex w-full cursor-pointer flex-col text-left focus:outline-none"
                >
                  {/* Uniform cover frame sized to fill the stage exactly. The
                      artwork uses object-fit: cover, so it zooms/crops to fill
                      every frame edge to edge with no empty band. */}
                  <div
                    style={{ height: gridLayout.frameH }}
                    className={`relative w-full overflow-hidden rounded-xl bg-elevated transition-all duration-200 ${
                      selected
                        ? 'ring-2 ring-brass ring-offset-2 ring-offset-stage shadow-[0_20px_42px_-18px_rgba(0,0,0,0.95)]'
                        : 'ring-1 ring-white/[0.07] group-hover:ring-white/[0.2] group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.88)]'
                    }`}
                  >
                    <GameCoverImage
                      game={game}
                      loading="lazy"
                      backdrop
                      className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </div>

                  {/* Clean two-line caption - fixed height so row stride is exact */}
                  <div className="shrink-0 overflow-hidden pt-2.5" style={{ height: CAPTION_H }}>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-[13px] font-medium tracking-[-0.01em] transition-colors ${
                          selected ? 'text-ink' : 'text-ink/90 group-hover:text-ink'
                        }`}
                      >
                        {game.title}
                      </span>
                      {shelved && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-brass"
                          title="On your shelf"
                        />
                      )}
                    </div>
                    <div className="tnum mt-0.5 flex items-center justify-between gap-2 text-[11px] text-ink-3">
                      <span className="truncate">
                        {consoleInfo ? game.dev : shortConsole} · {game.year}
                      </span>
                      <span
                        className="flex shrink-0 items-center gap-1.5 font-medium"
                        style={{ color: tierColor }}
                      >
                        <span className="h-1 w-1 rounded-full" style={{ background: tierColor }} />
                        {RARITY_LABEL[game.rarity]}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
                  </div>
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="no-scrollbar h-full w-full overflow-y-auto overscroll-contain">
            <div className="w-full">
            <div className="grid grid-cols-[1fr_104px_56px_118px] items-center gap-3 border-b border-hairline px-3 pb-2 text-[11px] font-medium text-ink-3">
              <span>Title</span>
              <span>{consoleInfo ? 'Format' : 'System'}</span>
              <span>Year</span>
              <span>Rank</span>
            </div>
            <div className="divide-y divide-hairline/60">
              {games.map((game) => {
                const selected = game.id === selectedId;
                const shelved = shelfIds.has(game.id);
                const shortConsole = CONSOLE_MAP[game.console].short;
                const tierColor = RARITY_DOT[game.rarity];
                return (
                  <button
                    key={game.id}
                    ref={(el) => {
                      if (el) itemRefs.current.set(game.id, el);
                      else itemRefs.current.delete(game.id);
                    }}
                    type="button"
                    onClick={() => onSelectGame(game, true)}
                    onDoubleClick={() => onLaunchGame(game)}
                    aria-pressed={selected}
                    className={`grid w-full cursor-pointer snap-start snap-always grid-cols-[1fr_104px_56px_118px] items-center gap-3 rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors ${
                      selected
                        ? 'bg-white/[0.08] text-ink'
                        : 'text-ink-2 hover:bg-white/[0.035] hover:text-ink'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <GameCoverImage
                        game={game}
                        alt=""
                        className="h-9 w-7 shrink-0 rounded-[4px] bg-elevated object-contain ring-1 ring-white/10"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-medium text-ink">{game.title}</span>
                          {shelved && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />}
                        </span>
                        <span className="block truncate text-[11px] text-ink-3">{game.dev}</span>
                      </span>
                    </span>
                    <span className={consoleInfo ? 'font-mono text-[11.5px] text-ink-3' : 'text-ink-2'}>
                      {consoleInfo ? game.format : shortConsole}
                    </span>
                    <span className="tnum text-ink-3">{game.year}</span>
                    <span className="flex items-center gap-1.5 text-[12px] font-medium">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: tierColor }} />
                      <span style={{ color: tierColor }}>{RARITY_LABEL[game.rarity]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
