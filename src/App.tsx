import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CONSOLE_MAP, GAMES, RARITY_ORDER, type Game, type PlayableConsoleId } from './data';
import { Inspector } from './components/Inspector';
import { LaunchOverlay, type SaveSlot } from './components/LaunchOverlay';
import { LibraryStage, type LayoutMode } from './components/LibraryStage';
import { Sidebar, type NavTarget } from './components/Sidebar';
import type { SortKey } from './components/SortSelect';
import { ChronicleView } from './views/ChronicleView';
import { PreservationView } from './views/PreservationView';

const SHELF_KEY = 'jrpg-legends-shelf-v4';
const SAVES_KEY = 'jrpg-legends-saves-v2';

type AllSaves = Record<string, Partial<Record<1 | 2 | 3, SaveSlot>>>;

export default function App() {
  const [target, setTarget] = useState<NavTarget>({ kind: 'all' });
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('rarity');
  const [layout, setLayout] = useState<LayoutMode>('grid');
  const [selectedId, setSelectedId] = useState<string>('earthbound');
  const [launching, setLaunching] = useState<Game | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [mobileInspector, setMobileInspector] = useState(false);
  const [whisper, setWhisper] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const whisperTimer = useRef<number | undefined>(undefined);

  const [shelfIds, setShelfIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem(SHELF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
          return new Set(parsed);
        }
      }
    } catch {
      /* ignore unavailable storage */
    }
    return new Set(['chrono-trigger', 'earthbound', 'final-fantasy-vi']);
  });

  const [saves, setSaves] = useState<AllSaves>(() => {
    try {
      const raw = localStorage.getItem(SAVES_KEY);
      if (raw) return JSON.parse(raw) as AllSaves;
    } catch {
      /* ignore */
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(SHELF_KEY, JSON.stringify([...shelfIds]));
    } catch {
      /* ignore */
    }
  }, [shelfIds]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVES_KEY, JSON.stringify(saves));
    } catch {
      /* ignore */
    }
  }, [saves]);

  const showWhisper = useCallback((msg: string) => {
    setWhisper(msg);
    window.clearTimeout(whisperTimer.current);
    whisperTimer.current = window.setTimeout(() => setWhisper(null), 2000);
  }, []);

  const isLibrary =
    target.kind === 'all' || target.kind === 'rare' || target.kind === 'shelf' || target.kind === 'console';

  const visibleGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = GAMES.filter((g) => {
      if (target.kind === 'rare' && g.rarity !== 'Grail' && g.rarity !== 'Legendary') return false;
      if (target.kind === 'shelf' && !shelfIds.has(g.id)) return false;
      if (target.kind === 'console' && g.console !== target.id) return false;
      if (!q) return true;
      const sys = CONSOLE_MAP[g.console];
      return [g.title, g.dev, g.console, sys.name, sys.maker, g.genre, String(g.year), ...g.tags]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    const out = [...list];
    switch (sort) {
      case 'title':
        out.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'year-asc':
        out.sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
        break;
      case 'year-desc':
        out.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
        break;
      default:
        out.sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity] || b.year - a.year);
    }
    return out;
  }, [target, query, sort, shelfIds]);

  const activeGame = useMemo(() => {
    if (!visibleGames.length) return null;
    return visibleGames.find((g) => g.id === selectedId) ?? visibleGames[0];
  }, [visibleGames, selectedId]);

  const toggleShelf = useCallback(
    (g: Game) => {
      setShelfIds((prev) => {
        const next = new Set(prev);
        if (next.has(g.id)) {
          next.delete(g.id);
          showWhisper(`Removed ${g.title}`);
        } else {
          next.add(g.id);
          showWhisper(`Saved ${g.title} to shelf`);
        }
        return next;
      });
    },
    [showWhisper],
  );

  const handleSelectNav = useCallback((next: NavTarget) => {
    setTarget(next);
    setMobileInspector(false);
  }, []);

  const handleOpenConsole = useCallback((id: PlayableConsoleId) => {
    setQuery('');
    setTarget({ kind: 'console', id });
    setMobileInspector(false);
  }, []);

  const handleInspectFromChronicle = useCallback((g: Game) => {
    setQuery('');
    setTarget({ kind: 'all' });
    setSelectedId(g.id);
    setMobileInspector(true);
  }, []);

  const handleSelectGame = useCallback((g: Game, openSheetOnMobile?: boolean) => {
    setSelectedId(g.id);
    if (openSheetOnMobile && window.innerWidth < 1024) {
      setMobileInspector(true);
    }
  }, []);

  // Unified native keyboard navigation inside the library stage
  useEffect(() => {
    if (!isLibrary || launching) return;

    const onKey = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      const inInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }

      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (inInput) {
          if (query) setQuery('');
          searchRef.current?.blur();
        } else if (mobileInspector) {
          setMobileInspector(false);
        } else if (mobileMenu) {
          setMobileMenu(false);
        }
        return;
      }

      if (inInput || visibleGames.length === 0) return;

      const idx = Math.max(
        0,
        visibleGames.findIndex((g) => g.id === activeGame?.id),
      );

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        let cols = 1;
        if (layout === 'grid') {
          const grid = document.querySelector('[data-library-grid]');
          if (grid) {
            const template = getComputedStyle(grid).gridTemplateColumns;
            cols = Math.max(1, template.split(' ').filter(Boolean).length);
          }
        }
        const step =
          e.key === 'ArrowRight'
            ? 1
            : e.key === 'ArrowLeft'
              ? -1
              : e.key === 'ArrowDown'
                ? cols
                : -cols;
        const nextIdx = Math.min(visibleGames.length - 1, Math.max(0, idx + step));
        setSelectedId(visibleGames[nextIdx].id);
        return;
      }

      if (e.key === 'Enter' && activeGame) {
        e.preventDefault();
        setLaunching(activeGame);
        return;
      }

      if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey && activeGame) {
        e.preventDefault();
        toggleShelf(activeGame);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLibrary, launching, query, mobileInspector, mobileMenu, visibleGames, activeGame, layout, toggleShelf]);

  const stageTitle =
    target.kind === 'all'
      ? 'All Games'
      : target.kind === 'rare'
        ? 'Grails & Rare'
        : target.kind === 'shelf'
          ? 'My Shelf'
          : target.kind === 'console'
            ? CONSOLE_MAP[target.id].name
            : '';

  const consoleInfo = target.kind === 'console' ? CONSOLE_MAP[target.id] : undefined;

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-rail text-ink">
      <Sidebar
        target={target}
        onSelect={handleSelectNav}
        shelfCount={shelfIds.size}
        mobileOpen={mobileMenu}
        onCloseMobile={() => setMobileMenu(false)}
      />

      <main className="flex min-h-0 min-w-0 flex-1">
        {isLibrary && (
          <>
            <LibraryStage
              title={stageTitle}
              consoleInfo={consoleInfo}
              games={visibleGames}
              totalInArchive={GAMES.length}
              selectedId={activeGame?.id ?? null}
              shelfIds={shelfIds}
              query={query}
              onQuery={setQuery}
              sort={sort}
              onSort={setSort}
              layout={layout}
              onLayout={setLayout}
              onSelectGame={handleSelectGame}
              onLaunchGame={setLaunching}
              onOpenMenu={() => setMobileMenu(true)}
              onResetToAll={() => {
                setQuery('');
                setTarget({ kind: 'all' });
              }}
              isScoped={target.kind !== 'all'}
              searchInputRef={searchRef}
            />
            <Inspector
              game={activeGame}
              shelved={activeGame ? shelfIds.has(activeGame.id) : false}
              onToggleShelf={toggleShelf}
              onLaunch={setLaunching}
              mobileOpen={mobileInspector}
              onCloseMobile={() => setMobileInspector(false)}
            />
          </>
        )}

        {target.kind === 'chronicle' && (
          <ChronicleView
            onInspectGame={handleInspectFromChronicle}
            onOpenMenu={() => setMobileMenu(true)}
          />
        )}

        {target.kind === 'preservation' && (
          <PreservationView
            onOpenConsole={handleOpenConsole}
            onOpenMenu={() => setMobileMenu(true)}
          />
        )}
      </main>

      {launching && (
        <LaunchOverlay
          game={launching}
          slots={saves[launching.id] ?? {}}
          onSaveSlot={(slot, elapsed) =>
            setSaves((prev) => ({
              ...prev,
              [launching.id]: {
                ...(prev[launching.id] ?? {}),
                [slot]: { savedAt: new Date().toISOString(), elapsed },
              },
            }))
          }
          onLoadSlot={(slot) => saves[launching.id]?.[slot]}
          onClose={() => setLaunching(null)}
        />
      )}

      {/* Single quiet status whisper */}
      {whisper && (
        <div
          role="status"
          aria-live="polite"
          className="anim-lift pointer-events-none fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-hairline-strong bg-[#151820]/95 px-4 py-1.5 text-[12px] font-medium text-ink shadow-[0_14px_34px_-10px_rgba(0,0,0,0.85)] backdrop-blur-md"
        >
          {whisper}
        </div>
      )}
    </div>
  );
}
